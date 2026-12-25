const { z } = require('zod');
const db = require('../db/pool');
const { httpsUrl } = require('../utils/schemas');
const { HttpError, asyncHandler } = require('../utils/httpError');
const { getAssignment, getCourse } = require('../services/access');
const { groupOfStudentInCourse } = require('../services/groups');

const assignmentBody = z.object({
  title: z.string().trim().min(2, 'Enter a title').max(200),
  description: z.string().trim().max(5000).default(''),
  dueDate: z.coerce.date({ message: 'Choose a due date and time' }),
  submissionType: z.enum(['individual', 'group'], { message: 'Choose individual or group' }),
  resourceLink: z.union([z.literal('').transform(() => null), httpsUrl]).nullish().transform((v) => v || null),
});

const statusQuery = z.object({ status: z.enum(['not_submitted', 'submitted', 'acknowledged']).optional() });

const create = asyncHandler(async (req, res) => {
  const course = await getCourse(req.params.id, req.user);
  const b = req.body;
  const { rows } = await db.query(
    `INSERT INTO assignments (course_id, title, description, due_date, submission_type, resource_link)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
    [course.id, b.title, b.description, b.dueDate, b.submissionType, b.resourceLink],
  );
  res.status(201).json(await getAssignment(rows[0].id, req.user));
});

const update = asyncHandler(async (req, res) => {
  const b = req.body;
  await db.withTransaction(async (client) => {
    // The lock stops a submission arriving between the check and the update.
    const { assignment } = await getAssignment(req.params.id, req.user, client, 'UPDATE');
    if (assignment.submissionType !== b.submissionType) {
      const { rowCount } = await client.query('SELECT 1 FROM submissions WHERE assignment_id = $1 LIMIT 1', [assignment.id]);
      if (rowCount) {
        const message = "Students have already submitted, so the submission type can't change";
        throw new HttpError(409, message, [{ path: 'submissionType', message }]);
      }
    }
    await client.query(
      `UPDATE assignments SET title=$2, description=$3, due_date=$4, submission_type=$5, resource_link=$6, updated_at=now()
        WHERE id=$1`,
      [assignment.id, b.title, b.description, b.dueDate, b.submissionType, b.resourceLink],
    );
  });
  res.json(await getAssignment(req.params.id, req.user));
});

const remove = asyncHandler(async (req, res) => {
  const { assignment } = await getAssignment(req.params.id, req.user);
  await db.query('DELETE FROM assignments WHERE id = $1', [assignment.id]);
  res.status(204).end();
});

// The submission that covers this student: their own, or their group's.
async function submissionFor(assignment, studentId, group) {
  const { rows } = await db.query(
    `SELECT s.status, s.work_link AS "workLink", s.note, s.submitted_at AS "submittedAt", su.name AS "submittedBy",
            s.acknowledged_at AS "acknowledgedAt", au.name AS "acknowledgedBy", s.submitted_at > $2 AS late
       FROM submissions s
       LEFT JOIN users su ON su.id = s.submitted_by
       LEFT JOIN users au ON au.id = s.acknowledged_by
      WHERE s.assignment_id = $1 AND ${assignment.submissionType === 'group' ? 's.group_id' : 's.student_id'} = $3`,
    [assignment.id, assignment.dueDate, assignment.submissionType === 'group' ? group?.id ?? null : studentId],
  );
  return rows[0] || null;
}

const getOne = asyncHandler(async (req, res) => {
  const { assignment, course } = await getAssignment(req.params.id, req.user);
  if (req.user.role === 'professor') return res.json({ assignment, course });

  const isGroup = assignment.submissionType === 'group';
  const group = isGroup ? await groupOfStudentInCourse(req.user.id, course.id) : null;
  const submission = await submissionFor(assignment, req.user.id, group);
  res.json({
    assignment,
    course,
    group,
    submission,
    // What the UI may offer. The submit and acknowledge endpoints enforce the same rules.
    permissions: {
      canSubmit: submission?.status !== 'acknowledged' && (!isGroup || Boolean(group)),
      canAcknowledge: submission?.status === 'submitted' && (!isGroup || group?.leaderId === req.user.id),
    },
  });
});

// Professor: who has submitted or acknowledged. Counts always cover everyone; `status` filters the rows.
const submissions = asyncHandler(async (req, res) => {
  const { assignment } = await getAssignment(req.params.id, req.user);
  const { rows } = await db.query(
    `SELECT u.id AS "studentId", u.name, u.email, st.roll_number AS "rollNumber",
            g.id AS "groupId", g.name AS "groupName", (g.leader_id = u.id) AS "isLeader",
            s.status, s.late, s.submitted_at AS "submittedAt", s.acknowledged_at AS "acknowledgedAt",
            sub.work_link AS "workLink", sub.note, su.name AS "submittedBy", au.name AS "acknowledgedBy"
       FROM student_assignment_status s
       JOIN users u ON u.id = s.student_id
       JOIN students st ON st.user_id = u.id
       LEFT JOIN groups g ON g.id = s.group_id
       LEFT JOIN submissions sub ON sub.id = s.submission_id
       LEFT JOIN users su ON su.id = sub.submitted_by
       LEFT JOIN users au ON au.id = sub.acknowledged_by
      WHERE s.assignment_id = $1
      ORDER BY lower(g.name) NULLS LAST, (g.leader_id = u.id) DESC NULLS LAST, u.name`,
    [assignment.id],
  );
  const count = (status) => rows.filter((r) => r.status === status).length;
  const { status } = req.query;
  res.json({
    counts: {
      total: rows.length,
      not_submitted: count('not_submitted'),
      submitted: count('submitted'),
      acknowledged: count('acknowledged'),
      late: rows.filter((r) => r.late).length,
    },
    submissions: status ? rows.filter((r) => r.status === status) : rows,
  });
});

module.exports = { assignmentBody, statusQuery, create, update, remove, getOne, submissions };
