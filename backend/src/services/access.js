const db = require('../db/pool');
const { HttpError } = require('../utils/httpError');

// Ownership and enrolment checks. Something the user can't see answers 404 rather than 403,
// so the API never confirms that an id exists. `q` is the pool, or a transaction's client.

const COURSE_COLS = `c.id, c.code, c.title, c.term, c.description, c.professor_id AS "professorId",
  pu.name AS "professorName"`;

// A course the user teaches (professor) or is enrolled in (student).
async function getCourse(courseId, user, q = db) {
  const isProfessor = user.role === 'professor';
  const { rows } = await q.query(
    `SELECT ${COURSE_COLS}${isProfessor ? ', c.join_code AS "joinCode"' : ''}
       FROM courses c JOIN users pu ON pu.id = c.professor_id
      WHERE c.id = $1 AND ${
        isProfessor
          ? 'c.professor_id = $2'
          : 'EXISTS (SELECT 1 FROM enrollments e WHERE e.course_id = c.id AND e.student_id = $2)'
      }`,
    [courseId, user.id],
  );
  if (!rows[0]) throw new HttpError(404, 'Course not found');
  return rows[0];
}

const ASSIGNMENT_COLS = `a.id, a.course_id AS "courseId", a.title, a.description, a.due_date AS "dueDate",
  a.submission_type AS "submissionType", a.resource_link AS "resourceLink",
  a.created_at AS "createdAt", a.updated_at AS "updatedAt"`;

// An assignment in a course the user can see. `lock` is 'SHARE' or 'UPDATE' inside a transaction.
async function getAssignment(assignmentId, user, q = db, lock) {
  const { rows } = await q.query(
    `SELECT ${ASSIGNMENT_COLS} FROM assignments a WHERE a.id = $1 ${lock ? `FOR ${lock}` : ''}`,
    [assignmentId],
  );
  const course = rows[0] && (await getCourse(rows[0].courseId, user, q).catch((err) => {
    if (err.status === 404) return null;
    throw err;
  }));
  if (!course) throw new HttpError(404, 'Assignment not found');
  return { assignment: rows[0], course };
}

module.exports = { COURSE_COLS, ASSIGNMENT_COLS, getCourse, getAssignment };
