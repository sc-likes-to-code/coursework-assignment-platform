const bcrypt = require('bcryptjs');
const { pool, withTransaction } = require('./pool');

// Demo data for local development and the public demo. The password is public on purpose.
const PASSWORD = 'Demo@1234';
const DAY = 86_400_000;
const at = (days) => new Date(Date.now() + days * DAY);

const PROFESSORS = [
  { key: 'rao', name: 'Dr. Meera Rao', email: 'professor@demo.edu', department: 'Computer Science' },
  { key: 'iyer', name: 'Dr. Karthik Iyer', email: 'karthik@demo.edu', department: 'Design' },
];

const STUDENTS = [
  ['aarav', 'Aarav Mehta', 'student@demo.edu'],
  ['diya', 'Diya Nair', 'diya@demo.edu'],
  ['kabir', 'Kabir Singh', 'kabir@demo.edu'],
  ['ananya', 'Ananya Das', 'ananya@demo.edu'],
  ['rohan', 'Rohan Gupta', 'rohan@demo.edu'],
  ['ishita', 'Ishita Bose', 'ishita@demo.edu'],
  ['vivaan', 'Vivaan Shah', 'vivaan@demo.edu'],
  ['sara', 'Sara Khan', 'sara@demo.edu'],
];

// In `submissions`: `by` is a student key, or a group name for group work. `ack` = already acknowledged.
const COURSES = [
  {
    prof: 'rao', code: 'CS301', title: 'Database Systems', term: 'Winter 2026', joinCode: 'DBSYS3',
    description: 'Relational modelling, SQL, transactions and query performance.',
    students: ['aarav', 'diya', 'kabir', 'ananya', 'rohan', 'ishita', 'vivaan'],
    groups: { 'Team Phoenix': ['aarav', 'diya', 'kabir'], 'Query Crew': ['ananya', 'rohan'], 'Index Squad': ['ishita'] },
    assignments: [
      { title: 'ER Modelling Exercise', type: 'individual', due: -6, description: 'Model a university library as an ER diagram and list the assumptions you made.',
        submissions: [['aarav', -8, true], ['diya', -7, true], ['kabir', -5, true], ['ananya', -7, true], ['rohan', -6.5, false], ['ishita', -9, true]] },
      { title: 'Database Design Report', type: 'group', due: 3, description: 'Design a normalised schema for a library system and justify each decision.\nInclude the ER diagram, the DDL and at least five sample queries.',
        submissions: [['Team Phoenix', -0.2, false], ['Query Crew', -1, true]] },
      { title: 'SQL Query Set 2', type: 'individual', due: 6, description: 'Joins, grouping and window functions. Ten queries against the sample dataset.',
        submissions: [['diya', -0.5, false], ['ananya', -1, true]] },
      { title: 'Transaction Isolation Lab', type: 'group', due: 14, description: 'Reproduce a dirty read, a non-repeatable read and a phantom read, then prevent each one.', submissions: [] },
    ],
  },
  {
    prof: 'rao', code: 'CS340', title: 'Web Application Engineering', term: 'Winter 2026', joinCode: 'WEBAPP',
    description: 'Building, testing and shipping full-stack applications.',
    students: ['aarav', 'diya', 'ananya', 'vivaan', 'sara'],
    groups: { 'Stack Overflowers': ['diya', 'aarav'], 'Merge Conflicts': ['sara', 'vivaan', 'ananya'] },
    assignments: [
      { title: 'Accessible Form Teardown', type: 'individual', due: -2, description: 'Audit a public sign-up form against WCAG AA and propose fixes.',
        submissions: [['aarav', -3, true], ['sara', -1, true], ['vivaan', -4, false]] },
      { title: 'Full-Stack Prototype', type: 'group', due: 10, description: 'A small full-stack prototype with authentication, a documented API and a deployed URL.',
        submissions: [['Merge Conflicts', -0.4, false]] },
    ],
  },
  {
    prof: 'iyer', code: 'DS210', title: 'Interaction Design', term: 'Winter 2026', joinCode: 'DESIGN',
    description: 'Research, prototyping and evaluating interfaces with real people.',
    students: ['aarav', 'kabir', 'ishita', 'sara'],
    groups: { 'Pixel Perfect': ['ishita', 'sara'] },
    assignments: [
      { title: 'Usability Test Plan', type: 'individual', due: 1, description: 'Write tasks, success measures and a script for a five-person usability test.',
        submissions: [['ishita', -1, true]] },
      { title: 'Campus App Redesign', type: 'group', due: 18, description: 'Redesign one flow of the campus app. Submit the prototype link and a one-page rationale.', submissions: [] },
    ],
  },
];

async function seed() {
  const existing = await pool.query('SELECT 1 FROM users WHERE lower(email) = $1', [PROFESSORS[0].email]);
  if (existing.rowCount) return console.log('Demo data already present, nothing to do');

  const hash = await bcrypt.hash(PASSWORD, 10);
  await withTransaction(async (c) => {
    const one = async (sql, params) => (await c.query(sql, params)).rows[0].id;
    const addUser = (name, email, role) =>
      one('INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,$4) RETURNING id', [name, email, hash, role]);

    const ids = {};
    for (const p of PROFESSORS) {
      ids[p.key] = await addUser(p.name, p.email, 'professor');
      await c.query('INSERT INTO professors (user_id, department) VALUES ($1,$2)', [ids[p.key], p.department]);
    }
    for (const [i, [key, name, email]] of STUDENTS.entries()) {
      ids[key] = await addUser(name, email, 'student');
      await c.query('INSERT INTO students (user_id, roll_number) VALUES ($1,$2)', [ids[key], `CS24-${String(i + 1).padStart(3, '0')}`]);
    }

    for (const course of COURSES) {
      const courseId = await one(
        'INSERT INTO courses (professor_id, code, title, term, description, join_code) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
        [ids[course.prof], course.code, course.title, course.term, course.description, course.joinCode],
      );
      for (const s of course.students) await c.query('INSERT INTO enrollments (course_id, student_id) VALUES ($1,$2)', [courseId, ids[s]]);

      const groups = {};
      for (const [name, members] of Object.entries(course.groups)) {
        const id = await one('INSERT INTO groups (course_id, name, leader_id) VALUES ($1,$2,$3) RETURNING id', [courseId, name, ids[members[0]]]);
        groups[name] = { id, leader: ids[members[0]] };
        for (const m of members) await c.query('INSERT INTO group_members (group_id, course_id, student_id) VALUES ($1,$2,$3)', [id, courseId, ids[m]]);
      }

      for (const a of course.assignments) {
        const assignmentId = await one(
          'INSERT INTO assignments (course_id, title, description, due_date, submission_type, resource_link) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
          [courseId, a.title, a.description, at(a.due), a.type, 'https://onedrive.live.com/'],
        );
        for (const [by, day, ack] of a.submissions) {
          const group = groups[by];
          const actor = group ? group.leader : ids[by];
          await c.query(
            `INSERT INTO submissions (assignment_id, student_id, group_id, status, work_link, submitted_by, submitted_at, acknowledged_by, acknowledged_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
            [assignmentId, group ? null : actor, group ? group.id : null, ack ? 'acknowledged' : 'submitted',
              'https://onedrive.live.com/', actor, at(day), ack ? actor : null, ack ? at(day + 0.05) : null],
          );
        }
      }
    }
  });
  console.log(`Demo data ready. Log in as student@demo.edu or professor@demo.edu, password ${PASSWORD}`);
}

seed()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
