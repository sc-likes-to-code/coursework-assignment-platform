-- Coursework - PostgreSQL schema.
-- Idempotent: safe to run repeatedly. Runs as one transaction; the lock serialises concurrent runs.
SELECT pg_advisory_xact_lock(724001);

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('student', 'professor');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE submission_type AS ENUM ('individual', 'group');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE submission_status AS ENUM ('submitted', 'acknowledged');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ───────────── People ─────────────
-- Credentials live in `users`; role-specific fields live in `students` and `professors`.
-- Other tables reference those two, so a professor can't be enrolled and a student can't own a course.
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(255) NOT NULL,
  password_hash TEXT         NOT NULL,
  role          user_role    NOT NULL,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_uq ON users (lower(email));

CREATE TABLE IF NOT EXISTS students (
  user_id     UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  roll_number VARCHAR(40)
);
CREATE UNIQUE INDEX IF NOT EXISTS students_roll_lower_uq ON students (lower(roll_number));

CREATE TABLE IF NOT EXISTS professors (
  user_id    UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  department VARCHAR(100)
);

-- ───────────── Courses ─────────────
CREATE TABLE IF NOT EXISTS courses (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  professor_id UUID         NOT NULL REFERENCES professors(user_id) ON DELETE CASCADE,
  code         VARCHAR(20)  NOT NULL,
  title        VARCHAR(150) NOT NULL,
  term         VARCHAR(40)  NOT NULL DEFAULT '',
  description  TEXT         NOT NULL DEFAULT '',
  join_code    CHAR(6)      NOT NULL UNIQUE,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS courses_professor_idx ON courses (professor_id);

CREATE TABLE IF NOT EXISTS enrollments (
  course_id   UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  student_id  UUID NOT NULL REFERENCES students(user_id) ON DELETE CASCADE,
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (course_id, student_id)
);
CREATE INDEX IF NOT EXISTS enrollments_student_idx ON enrollments (student_id);

CREATE TABLE IF NOT EXISTS assignments (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id       UUID            NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title           VARCHAR(200)    NOT NULL,
  description     TEXT            NOT NULL DEFAULT '',
  due_date        TIMESTAMPTZ     NOT NULL,
  submission_type submission_type NOT NULL,
  resource_link   TEXT,
  created_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ     NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS assignments_course_due_idx ON assignments (course_id, due_date);

-- ───────────── Groups ─────────────
CREATE TABLE IF NOT EXISTS groups (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id  UUID         NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  name       VARCHAR(100) NOT NULL,
  leader_id  UUID         NOT NULL,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
  UNIQUE (id, course_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS groups_course_name_uq ON groups (course_id, lower(name));

-- `course_id` is repeated here so the database itself can enforce two rules:
-- one group per student per course, and members must be enrolled in the group's course.
CREATE TABLE IF NOT EXISTS group_members (
  group_id   UUID NOT NULL,
  course_id  UUID NOT NULL,
  student_id UUID NOT NULL,
  joined_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, student_id),
  UNIQUE (course_id, student_id),
  FOREIGN KEY (group_id, course_id)   REFERENCES groups (id, course_id) ON DELETE CASCADE,
  FOREIGN KEY (course_id, student_id) REFERENCES enrollments (course_id, student_id) ON DELETE CASCADE
);

-- The leader must be a member of the group. Deferred, because the group row is inserted before its first member.
DO $$ BEGIN
  ALTER TABLE groups ADD CONSTRAINT groups_leader_is_member
    FOREIGN KEY (id, leader_id) REFERENCES group_members (group_id, student_id) DEFERRABLE INITIALLY DEFERRED;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ───────────── Submissions ─────────────
-- One row per piece of work, owned by exactly one student OR one group. Group members share a single row,
-- so the leader's acknowledgment is every member's acknowledgment.
CREATE TABLE IF NOT EXISTS submissions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id   UUID NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id      UUID REFERENCES students(user_id) ON DELETE CASCADE,
  group_id        UUID REFERENCES groups(id) ON DELETE CASCADE,
  status          submission_status NOT NULL DEFAULT 'submitted',
  work_link       TEXT NOT NULL,
  note            TEXT NOT NULL DEFAULT '',
  submitted_by    UUID REFERENCES students(user_id) ON DELETE SET NULL,
  submitted_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  acknowledged_by UUID REFERENCES students(user_id) ON DELETE SET NULL,
  acknowledged_at TIMESTAMPTZ,
  CONSTRAINT submissions_one_owner CHECK (num_nonnulls(student_id, group_id) = 1),
  CONSTRAINT submissions_ack_time  CHECK ((status = 'acknowledged') = (acknowledged_at IS NOT NULL)),
  UNIQUE (assignment_id, student_id),
  UNIQUE (assignment_id, group_id)
);
CREATE INDEX IF NOT EXISTS submissions_group_idx ON submissions (group_id);
CREATE INDEX IF NOT EXISTS submissions_student_idx ON submissions (student_id);

-- The status of every assignment for every enrolled student, whichever way it is submitted.
-- Dashboards, assignment pages and professor monitoring all read from here.
CREATE OR REPLACE VIEW student_assignment_status AS
SELECT a.id        AS assignment_id,
       a.course_id AS course_id,
       e.student_id,
       gm.group_id,
       COALESCE(si.id, sg.id)                                   AS submission_id,
       COALESCE(si.status::text, sg.status::text, 'not_submitted') AS status,
       COALESCE(si.submitted_at, sg.submitted_at)               AS submitted_at,
       COALESCE(si.acknowledged_at, sg.acknowledged_at)         AS acknowledged_at,
       COALESCE(COALESCE(si.submitted_at, sg.submitted_at) > a.due_date, FALSE) AS late
  FROM assignments a
  JOIN enrollments e       ON e.course_id = a.course_id
  LEFT JOIN group_members gm ON a.submission_type = 'group'
                            AND gm.course_id = a.course_id AND gm.student_id = e.student_id
  LEFT JOIN submissions si ON a.submission_type = 'individual'
                            AND si.assignment_id = a.id AND si.student_id = e.student_id
  LEFT JOIN submissions sg ON sg.assignment_id = a.id AND sg.group_id = gm.group_id;
