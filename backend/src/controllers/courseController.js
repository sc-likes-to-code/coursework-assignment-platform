const { z } = require('zod');
const db = require('../db/pool');
const makeJoinCode = require('../utils/joinCode');
const { HttpError, asyncHandler } = require('../utils/httpError');
const { COURSE_COLS, ASSIGNMENT_COLS, getCourse } = require('../services/access');
const { groupOfStudentInCourse, groupsForCourse } = require('../services/groups');

const courseBody = z.object({
  code: z.string().trim().toUpperCase().min(2, 'Enter a course code').max(20),
  title: z.string().trim().min(2, 'Enter a course title').max(150),
  term: z.string().trim().max(40).default(''),
  description: z.string().trim().max(2000).default(''),
});

const joinBody = z.object({
  joinCode: z.string().trim().toUpperCase().length(6, 'Join codes have 6 characters'),
});

// Counts over student_assignment_status rows `s`; shared by every progress figure.
const STATUS_COUNTS = `
  COUNT(s.assignment_id)::int AS total,
  COUNT(*) FILTER (WHERE s.status = 'acknowledged')::int AS acknowledged,
  COUNT(*) FILTER (WHERE s.status = 'submitted')::int AS submitted,
  COUNT(*) FILTER (WHERE s.status = 'not_submitted')::int AS "notSubmitted"`;

// Professor: courses taught, with student count and submission statuses.
// Student: enrolled courses, with their own progress and next deadline.
const list = asyncHandler(async (req, res) => {
  const { rows } =
    req.user.role === 'professor'
      ? await db.query(
          `SELECT ${COURSE_COLS}, c.join_code AS "joinCode",
                  (SELECT COUNT(*)::int FROM enrollments e WHERE e.course_id = c.id) AS "studentCount",
                  (SELECT COUNT(*)::int FROM assignments a WHERE a.course_id = c.id) AS "assignmentCount",
                  ${STATUS_COUNTS}
             FROM courses c
             JOIN users pu ON pu.id = c.professor_id
             LEFT JOIN student_assignment_status s ON s.course_id = c.id
            WHERE c.professor_id = $1
            GROUP BY c.id, pu.name ORDER BY c.code, c.created_at`,
          [req.user.id],
        )
      : await db.query(
          `SELECT ${COURSE_COLS}, ${STATUS_COUNTS},
                  (SELECT json_build_object('id', a.id, 'title', a.title, 'dueDate', a.due_date)
                     FROM student_assignment_status n JOIN assignments a ON a.id = n.assignment_id
                    WHERE n.course_id = c.id AND n.student_id = $1 AND n.status <> 'acknowledged'
                    ORDER BY a.due_date LIMIT 1) AS "nextDue"
             FROM enrollments e
             JOIN courses c ON c.id = e.course_id
             JOIN users pu ON pu.id = c.professor_id
             LEFT JOIN student_assignment_status s ON s.course_id = c.id AND s.student_id = e.student_id
            WHERE e.student_id = $1
            GROUP BY c.id, pu.name ORDER BY c.code, c.created_at`,
          [req.user.id],
        );
  res.json({ courses: rows });
});

const create = asyncHandler(async (req, res) => {
  const { code, title, term, description } = req.body;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const { rows } = await db.query(
      `INSERT INTO courses (professor_id, code, title, term, description, join_code) VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (join_code) DO NOTHING RETURNING id`,
      [req.user.id, code, title, term, description, makeJoinCode()],
    );
    if (rows[0]) return res.status(201).json({ course: await getCourse(rows[0].id, req.user) });
  }
  throw new HttpError(503, 'Could not generate a join code, please try again');
});

const join = asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT id FROM courses WHERE join_code = $1', [req.body.joinCode]);
  if (!rows[0]) throw new HttpError(404, 'No course matches that code. Check it with your professor.');
  const { rowCount } = await db.query(
    'INSERT INTO enrollments (course_id, student_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [rows[0].id, req.user.id],
  );
  if (!rowCount) throw new HttpError(409, 'You are already in this course');
  res.status(201).json({ course: await getCourse(rows[0].id, req.user) });
});

// One course with its assignments. Students also get their own status per assignment and their group.
const getOne = asyncHandler(async (req, res) => {
  const course = await getCourse(req.params.id, req.user);
  if (req.user.role === 'professor') {
    const [assignments, count] = await Promise.all([
      db.query(
        `SELECT ${ASSIGNMENT_COLS}, ${STATUS_COUNTS}
           FROM assignments a LEFT JOIN student_assignment_status s ON s.assignment_id = a.id
          WHERE a.course_id = $1 GROUP BY a.id ORDER BY a.due_date`,
        [course.id],
      ),
      db.query('SELECT COUNT(*)::int AS n FROM enrollments WHERE course_id = $1', [course.id]),
    ]);
    return res.json({ course: { ...course, studentCount: count.rows[0].n }, assignments: assignments.rows });
  }
  const [assignments, group] = await Promise.all([
    db.query(
      `SELECT ${ASSIGNMENT_COLS}, s.status, s.late, s.submitted_at AS "submittedAt", s.acknowledged_at AS "acknowledgedAt"
         FROM assignments a JOIN student_assignment_status s ON s.assignment_id = a.id AND s.student_id = $2
        WHERE a.course_id = $1 ORDER BY a.due_date`,
      [course.id, req.user.id],
    ),
    groupOfStudentInCourse(req.user.id, course.id),
  ]);
  res.json({ course, assignments: assignments.rows, group });
});

// Professor: everyone enrolled with their progress, plus the course's groups.
const people = asyncHandler(async (req, res) => {
  const course = await getCourse(req.params.id, req.user);
  const [students, groups] = await Promise.all([
    db.query(
      `SELECT u.id, u.name, u.email, st.roll_number AS "rollNumber", g.name AS "groupName", ${STATUS_COUNTS}
         FROM enrollments e
         JOIN users u ON u.id = e.student_id
         JOIN students st ON st.user_id = u.id
         LEFT JOIN group_members gm ON gm.course_id = e.course_id AND gm.student_id = e.student_id
         LEFT JOIN groups g ON g.id = gm.group_id
         LEFT JOIN student_assignment_status s ON s.course_id = e.course_id AND s.student_id = e.student_id
        WHERE e.course_id = $1
        GROUP BY u.id, st.roll_number, g.name ORDER BY u.name`,
      [course.id],
    ),
    groupsForCourse(course.id),
  ]);
  res.json({ students: students.rows, groups });
});

module.exports = { courseBody, joinBody, list, create, join, getOne, people };
