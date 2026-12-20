const { z } = require('zod');
const db = require('../db/pool');
const { HttpError, asyncHandler } = require('../utils/httpError');
const { APPLIES } = require('../services/progressService');
const { requireMember } = require('./groupController');

const onedriveUrl = z
  .string()
  .trim()
  .url()
  .refine((u) => /^https:\/\//i.test(u), 'Link must use https');

const assignmentBody = z
  .object({
    title: z.string().trim().min(2).max(200),
    description: z.string().trim().max(5000).default(''),
    dueDate: z.coerce.date(),
    onedriveLink: onedriveUrl,
    assignToAll: z.boolean().default(true),
    groupIds: z.array(z.string().uuid()).default([]),
  })
  .refine((v) => v.assignToAll || v.groupIds.length > 0, {
    message: 'Select at least one group, or assign to all',
    path: ['groupIds'],
  });

const idParam = z.object({ id: z.string().uuid() });
const submissionBody = z.object({ groupId: z.string().uuid() });

const ASSIGNMENT_COLS = `a.id, a.title, a.description, a.due_date AS "dueDate", a.onedrive_link AS "onedriveLink",
  a.assign_to_all AS "assignToAll", a.created_at AS "createdAt", a.updated_at AS "updatedAt"`;

async function writeTargets(client, assignmentId, assignToAll, groupIds) {
  await client.query('DELETE FROM assignment_groups WHERE assignment_id = $1', [assignmentId]);
  if (assignToAll) return;
  const unique = [...new Set(groupIds)];
  const found = await client.query('SELECT id FROM groups WHERE id = ANY($1::uuid[])', [unique]);
  if (found.rowCount !== unique.length) throw new HttpError(400, 'One or more selected groups do not exist');
  await client.query(
    'INSERT INTO assignment_groups (assignment_id, group_id) SELECT $1, UNNEST($2::uuid[])',
    [assignmentId, unique],
  );
}

async function loadAssignment(id) {
  const { rows } = await db.query(
    `SELECT ${ASSIGNMENT_COLS},
            COALESCE((SELECT json_agg(json_build_object('id', g.id, 'name', g.name) ORDER BY g.name)
                        FROM assignment_groups ag JOIN groups g ON g.id = ag.group_id
                       WHERE ag.assignment_id = a.id), '[]') AS groups
       FROM assignments a WHERE a.id = $1`,
    [id],
  );
  if (!rows[0]) throw new HttpError(404, 'Assignment not found');
  return rows[0];
}

async function withTransaction(fn) {
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

const create = asyncHandler(async (req, res) => {
  const b = req.body;
  const id = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO assignments (title, description, due_date, onedrive_link, assign_to_all, created_by)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [b.title, b.description, b.dueDate, b.onedriveLink, b.assignToAll, req.user.id],
    );
    await writeTargets(client, rows[0].id, b.assignToAll, b.groupIds);
    return rows[0].id;
  });
  res.status(201).json({ assignment: await loadAssignment(id) });
});

const update = asyncHandler(async (req, res) => {
  const b = req.body;
  await withTransaction(async (client) => {
    const { rowCount } = await client.query(
      `UPDATE assignments SET title=$2, description=$3, due_date=$4, onedrive_link=$5, assign_to_all=$6, updated_at=now()
        WHERE id=$1`,
      [req.params.id, b.title, b.description, b.dueDate, b.onedriveLink, b.assignToAll],
    );
    if (!rowCount) throw new HttpError(404, 'Assignment not found');
    await writeTargets(client, req.params.id, b.assignToAll, b.groupIds);
  });
  res.json({ assignment: await loadAssignment(req.params.id) });
});

const remove = asyncHandler(async (req, res) => {
  const { rowCount } = await db.query('DELETE FROM assignments WHERE id = $1', [req.params.id]);
  if (!rowCount) throw new HttpError(404, 'Assignment not found');
  res.status(204).end();
});

// Admin: all assignments with confirmation counts. Student: all assignments plus the status of
// each of the student's groups that the assignment applies to.
const list = asyncHandler(async (req, res) => {
  if (req.user.role === 'admin') {
    const { rows } = await db.query(
      `SELECT ${ASSIGNMENT_COLS},
              (SELECT COUNT(*)::int FROM groups g WHERE ${APPLIES}) AS "totalGroups",
              (SELECT COUNT(*)::int FROM submissions s WHERE s.assignment_id = a.id AND s.status = 'confirmed') AS "confirmedGroups"
         FROM assignments a ORDER BY a.due_date`,
    );
    return res.json({ assignments: rows });
  }

  const { rows } = await db.query(
    `SELECT ${ASSIGNMENT_COLS},
            COALESCE(json_agg(json_build_object(
              'groupId', g.id, 'groupName', g.name,
              'status', COALESCE(s.status::text, 'not_submitted'),
              'confirmedAt', s.confirmed_at,
              'late', (s.status = 'confirmed' AND s.confirmed_at > a.due_date)
            ) ORDER BY g.name) FILTER (WHERE g.id IS NOT NULL), '[]') AS submissions
       FROM assignments a
       LEFT JOIN group_members gm ON gm.user_id = $1
       LEFT JOIN groups g ON g.id = gm.group_id AND ${APPLIES}
       LEFT JOIN submissions s ON s.assignment_id = a.id AND s.group_id = g.id
      GROUP BY a.id ORDER BY a.due_date`,
    [req.user.id],
  );
  res.json({ assignments: rows });
});

const getOne = asyncHandler(async (req, res) => {
  const assignment = await loadAssignment(req.params.id);
  res.json({ assignment });
});

// Two-step confirmation, enforced server-side:
//   step 1  POST /assignments/:id/submission/request  {groupId}  -> status 'pending'   ("Yes, I have submitted")
//   step 2  POST /assignments/:id/submission/confirm  {groupId}  -> status 'confirmed' (final confirm)
async function assertApplicable(assignmentId, groupId) {
  const { rows } = await db.query(
    `SELECT a.id FROM assignments a JOIN groups g ON g.id = $2 WHERE a.id = $1 AND ${APPLIES}`,
    [assignmentId, groupId],
  );
  if (!rows[0]) throw new HttpError(400, 'This assignment is not assigned to that group');
}

const requestSubmission = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { groupId } = req.body;
  await requireMember(groupId, req.user.id);
  await assertApplicable(id, groupId);

  const { rows } = await db.query(
    `INSERT INTO submissions (assignment_id, group_id, requested_by) VALUES ($1,$2,$3)
     ON CONFLICT (assignment_id, group_id) DO NOTHING RETURNING id`,
    [id, groupId, req.user.id],
  );
  if (!rows[0]) throw new HttpError(409, 'Submission has already been started or confirmed for this group');
  res.status(201).json({ status: 'pending' });
});

const confirmSubmission = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { groupId } = req.body;
  await requireMember(groupId, req.user.id);

  const { rows } = await db.query(
    `UPDATE submissions SET status='confirmed', confirmed_by=$3, confirmed_at=now()
      WHERE assignment_id=$1 AND group_id=$2 AND status='pending' RETURNING confirmed_at`,
    [id, groupId, req.user.id],
  );
  if (!rows[0]) {
    throw new HttpError(409, 'Nothing to confirm: start with "Yes, I have submitted" first, or it is already confirmed');
  }
  res.json({ status: 'confirmed', confirmedAt: rows[0].confirmed_at });
});

// Step 1 can be cancelled before the final confirmation.
const cancelSubmission = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { groupId } = req.body;
  await requireMember(groupId, req.user.id);
  const { rowCount } = await db.query(
    "DELETE FROM submissions WHERE assignment_id=$1 AND group_id=$2 AND status='pending'",
    [id, groupId],
  );
  if (!rowCount) throw new HttpError(409, 'No pending submission to cancel');
  res.status(204).end();
});

module.exports = {
  assignmentBody, idParam, submissionBody,
  create, update, remove, list, getOne,
  requestSubmission, confirmSubmission, cancelSubmission,
};
