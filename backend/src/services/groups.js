const db = require('../db/pool');

const SELECT_GROUP = `
  SELECT g.id, g.name, g.course_id AS "courseId", c.code AS "courseCode", c.title AS "courseTitle",
         g.leader_id AS "leaderId",
         (SELECT json_agg(json_build_object('id', u.id, 'name', u.name, 'email', u.email, 'isLeader', u.id = g.leader_id)
                          ORDER BY (u.id = g.leader_id) DESC, gm.joined_at, u.name)
            FROM group_members gm JOIN users u ON u.id = gm.student_id WHERE gm.group_id = g.id) AS members,
         EXISTS (SELECT 1 FROM submissions s WHERE s.group_id = g.id) AS locked,
         (SELECT COUNT(*)::int FROM assignments a WHERE a.course_id = g.course_id AND a.submission_type = 'group') AS total,
         (SELECT COUNT(*)::int FROM submissions s WHERE s.group_id = g.id AND s.status = 'acknowledged') AS acknowledged
    FROM groups g JOIN courses c ON c.id = g.course_id`;

const groupById = async (id, q = db) => (await q.query(`${SELECT_GROUP} WHERE g.id = $1`, [id])).rows[0] || null;

const groupsForCourse = async (courseId) =>
  (await db.query(`${SELECT_GROUP} WHERE g.course_id = $1 ORDER BY lower(g.name)`, [courseId])).rows;

const groupsForStudent = async (studentId) =>
  (
    await db.query(
      `${SELECT_GROUP} WHERE g.id IN (SELECT group_id FROM group_members WHERE student_id = $1) ORDER BY c.code`,
      [studentId],
    )
  ).rows;

const groupOfStudentInCourse = async (studentId, courseId, q = db) =>
  (
    await q.query(
      `${SELECT_GROUP} WHERE g.id = (SELECT group_id FROM group_members WHERE student_id = $1 AND course_id = $2)`,
      [studentId, courseId],
    )
  ).rows[0] || null;

module.exports = { groupById, groupsForCourse, groupsForStudent, groupOfStudentInCourse };
