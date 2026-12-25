const { z } = require('zod');
const db = require('../db/pool');
const { httpsUrl } = require('../utils/schemas');
const { HttpError, asyncHandler } = require('../utils/httpError');
const { getAssignment } = require('../services/access');

const submitBody = z.object({
  workLink: httpsUrl,
  note: z.string().trim().max(1000).default(''),
});

// Resolves who owns the submission: the student, or their group in this course.
// Locking the group row keeps its membership and leader fixed until the transaction ends.
async function resolveOwner(client, assignment, studentId) {
  if (assignment.submissionType === 'individual') return { column: 'student_id', id: studentId, canAcknowledge: true };
  const { rows } = await client.query(
    `SELECT g.id, g.leader_id FROM groups g
       JOIN group_members gm ON gm.group_id = g.id
      WHERE gm.course_id = $1 AND gm.student_id = $2 FOR UPDATE OF g`,
    [assignment.courseId, studentId],
  );
  if (!rows[0]) throw new HttpError(403, 'Join or create a group in this course first');
  return { column: 'group_id', id: rows[0].id, canAcknowledge: rows[0].leader_id === studentId };
}

// Step 1: hand in a link. Any group member can do this, and can replace the link until it is acknowledged.
const submit = asyncHandler(async (req, res) => {
  await db.withTransaction(async (client) => {
    const { assignment } = await getAssignment(req.params.id, req.user, client, 'SHARE');
    const owner = await resolveOwner(client, assignment, req.user.id);
    const { rowCount } = await client.query(
      `INSERT INTO submissions (assignment_id, ${owner.column}, work_link, note, submitted_by) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (assignment_id, ${owner.column}) DO UPDATE
         SET work_link = EXCLUDED.work_link, note = EXCLUDED.note, submitted_by = EXCLUDED.submitted_by, submitted_at = now()
       WHERE submissions.status = 'submitted'`,
      [assignment.id, owner.id, req.body.workLink, req.body.note, req.user.id],
    );
    if (!rowCount) throw new HttpError(409, "This submission is already acknowledged, so it can't be changed");
  });
  res.json({ status: 'submitted' });
});

// Step 2: acknowledge. Final. For group work only the leader can, and it applies to every member.
const acknowledge = asyncHandler(async (req, res) => {
  const acknowledgedAt = await db.withTransaction(async (client) => {
    const { assignment } = await getAssignment(req.params.id, req.user, client, 'SHARE');
    const owner = await resolveOwner(client, assignment, req.user.id);
    if (!owner.canAcknowledge) throw new HttpError(403, 'Only the group leader can acknowledge this submission');
    const { rows } = await client.query(
      `UPDATE submissions SET status = 'acknowledged', acknowledged_by = $3, acknowledged_at = now()
        WHERE assignment_id = $1 AND ${owner.column} = $2 AND status = 'submitted' RETURNING acknowledged_at`,
      [assignment.id, owner.id, req.user.id],
    );
    if (!rows[0]) {
      const existing = await client.query(
        `SELECT 1 FROM submissions WHERE assignment_id = $1 AND ${owner.column} = $2`, [assignment.id, owner.id]);
      throw new HttpError(409, existing.rowCount ? 'This submission is already acknowledged' : 'Submit your work before acknowledging it');
    }
    return rows[0].acknowledged_at;
  });
  res.json({ status: 'acknowledged', acknowledgedAt });
});

module.exports = { submitBody, submit, acknowledge };
