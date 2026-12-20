const { z } = require('zod');
const db = require('../db/pool');
const { HttpError, asyncHandler } = require('../utils/httpError');
const { groupProgress } = require('../services/progressService');

const createSchema = z.object({ name: z.string().trim().min(2).max(100) });

// Add by email OR student id.
const addMemberSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().optional(),
    studentId: z.string().uuid().optional(),
  })
  .refine((v) => v.email || v.studentId, { message: 'Provide an email or studentId' });

const idParam = z.object({ id: z.string().uuid() });
const memberParams = z.object({ id: z.string().uuid(), userId: z.string().uuid() });

async function requireMember(groupId, userId) {
  const { rows } = await db.query('SELECT 1 FROM group_members WHERE group_id = $1 AND user_id = $2', [groupId, userId]);
  if (!rows[0]) throw new HttpError(403, 'You are not a member of this group');
}

async function loadGroup(groupId) {
  const { rows } = await db.query(
    `SELECT g.id, g.name, g.created_by AS "createdBy", g.created_at AS "createdAt",
            COALESCE(json_agg(json_build_object('id', u.id, 'name', u.name, 'email', u.email)
                              ORDER BY gm.joined_at) FILTER (WHERE u.id IS NOT NULL), '[]') AS members
       FROM groups g
       LEFT JOIN group_members gm ON gm.group_id = g.id
       LEFT JOIN users u ON u.id = gm.user_id
      WHERE g.id = $1
      GROUP BY g.id`,
    [groupId],
  );
  if (!rows[0]) throw new HttpError(404, 'Group not found');
  return rows[0];
}

const create = asyncHandler(async (req, res) => {
  const client = await db.pool.connect();
  let groupId;
  try {
    await client.query('BEGIN');
    const g = await client.query('INSERT INTO groups (name, created_by) VALUES ($1, $2) RETURNING id', [
      req.body.name,
      req.user.id,
    ]);
    groupId = g.rows[0].id;
    await client.query('INSERT INTO group_members (group_id, user_id) VALUES ($1, $2)', [groupId, req.user.id]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') throw new HttpError(409, 'A group with this name already exists');
    throw err;
  } finally {
    client.release();
  }
  const group = await loadGroup(groupId);
  res.status(201).json({ group: { ...group, progress: await groupProgress(groupId) } });
});

const listMine = asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT group_id FROM group_members WHERE user_id = $1 ORDER BY joined_at', [req.user.id]);
  const groups = await Promise.all(
    rows.map(async ({ group_id }) => ({ ...(await loadGroup(group_id)), progress: await groupProgress(group_id) })),
  );
  res.json({ groups });
});

const getOne = asyncHandler(async (req, res) => {
  await requireMember(req.params.id, req.user.id);
  const group = await loadGroup(req.params.id);
  res.json({ group: { ...group, progress: await groupProgress(group.id) } });
});

const addMember = asyncHandler(async (req, res) => {
  const groupId = req.params.id;
  await requireMember(groupId, req.user.id);

  const { email, studentId } = req.body;
  const { rows } = await db.query(
    `SELECT id, role FROM users WHERE ${studentId ? 'id = $1' : 'lower(email) = $1'}`,
    [studentId || email],
  );
  const target = rows[0];
  if (!target) throw new HttpError(404, 'No student found with that email or ID');
  if (target.role !== 'student') throw new HttpError(400, 'Only students can be added to groups');

  const result = await db.query(
    'INSERT INTO group_members (group_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [groupId, target.id],
  );
  if (result.rowCount === 0) throw new HttpError(409, 'Student is already in this group');
  res.status(201).json({ group: await loadGroup(groupId) });
});

// The group creator can remove anyone; any member can remove themself (leave).
const removeMember = asyncHandler(async (req, res) => {
  const { id: groupId, userId } = req.params;
  await requireMember(groupId, req.user.id);
  const group = await loadGroup(groupId);
  if (userId !== req.user.id && group.createdBy !== req.user.id) {
    throw new HttpError(403, 'Only the group creator can remove other members');
  }
  if (userId === group.createdBy && group.members.length > 1) {
    throw new HttpError(400, 'The creator cannot leave while other members remain');
  }
  const result = await db.query('DELETE FROM group_members WHERE group_id = $1 AND user_id = $2', [groupId, userId]);
  if (result.rowCount === 0) throw new HttpError(404, 'That student is not in this group');
  // A group with no members is deleted (cascades submissions).
  await db.query(
    'DELETE FROM groups WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM group_members WHERE group_id = $1)',
    [groupId],
  );
  res.status(204).end();
});

module.exports = { createSchema, addMemberSchema, idParam, memberParams, create, listMine, getOne, addMember, removeMember, requireMember };
