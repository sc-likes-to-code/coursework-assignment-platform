<div align="center">

<img src="frontend/public/favicon.svg" alt="Coursework logo" width="72" height="72">

# Coursework

**Courses, groups and assignment submissions for students and professors**

Students join a course, submit work, and acknowledge it as final.<br>
For group work, the leader signs off once and every member sees it.

<img src="docs/screenshots/student-dashboard.png" alt="Student dashboard with a grid of course cards" width="49%"> <img src="docs/screenshots/professor-dashboard-dark.png" alt="Professor dashboard in dark mode" width="49%">

</div>

| | Link |
|---|---|
| Live app | https://coursework-platform-web.vercel.app |
| Live API health check | https://coursework-platform-api.vercel.app/api/health |

**Demo accounts** (also one click away on the login page). The password for both is `Demo@1234`.

| Role | Email |
|---|---|
| Student, leads "Team Phoenix" in CS301 | `student@demo.edu` |
| Professor | `professor@demo.edu` |

To see the group flow from the other side, log in as `diya@demo.edu`, a member of Team Phoenix who can't acknowledge.

## Contents

1. [What changed from Round 1](#1-what-changed-from-round-1)
2. [UI/UX choices and why](#2-uiux-choices-and-why)
3. [Run it locally](#3-run-it-locally)
4. [Screens](#4-screens)
5. [Component structure](#5-component-structure)
6. [Database](#6-database)
7. [API](#7-api)
8. [Tests](#8-tests)
9. [Deployment](#9-deployment)

---

## 1. What changed from Round 1

[Round 1](https://github.com/sc-likes-to-code/student-group-assignment-system) tracked group confirmations against one
global list of assignments. This repository continues from that commit history.

| Area | Round 1 | Round 2 |
|---|---|---|
| Structure | One list of assignments | Courses with join codes, enrolment and their own assignments |
| Submission types | Group only | Individual or group, chosen per assignment |
| Group sign-off | Any member could confirm | Only the leader acknowledges, for everyone |
| Professors | One seeded admin | Professors register and see only their own courses |
| Monitoring | Group and student views | Per-student table, filtered by status on the server |
| Forms | Browser validation | Inline errors, loaders, and API errors shown on the right field |

The rules and the approaches considered are in [docs/design.md](docs/design.md).

---

## 2. UI/UX choices and why

| Choice | Reason |
|---|---|
| **Two visible steps: submit, then acknowledge** | "I uploaded something" and "this is final" are different statements. Separating them lets a group fix a wrong link before the leader commits everyone to it. |
| **The interface explains who can act** | Members don't get a disabled button. They see "Waiting for Aarav Mehta to acknowledge this for the group", which answers the obvious next question. |
| **Group changes arrive on their own** | The assignment page refreshes in the background, so when the leader acknowledges, members see the badge, bar and checkmarks change without reloading. |
| **Status is always icon + text + colour** | Colour alone fails colour-blind readers and greyscale prints. |
| **One bar for submission breakdown, with the counts written out** | Professors want "how many are left?". A bar with numbers answers that faster than a pie chart, and fits on a phone. |
| **Course cards lead with the next deadline** | It is the reason a student opens the app. The most urgent unfinished item is on the card, not a click away. |
| **Validate on leaving a field, then live** | Errors don't appear while someone is still typing, and clear as soon as the mistake is fixed. |
| **Skeletons shaped like the page** | The layout doesn't jump when data arrives. |
| **One loud moment** | Acknowledging stamps a "received" seal. Everything else uses short, quiet motion, so the final step feels final. |
| **Reduced motion is respected** | Animations are switched off for people who ask their system for that. |
| **Academic look, light and dark** | Navy, paper tones and serif headings suit a university, and keep attention on the work. |

---

## 3. Run it locally

You need **Node.js 22+** and **Docker**.

### Option A: everything in Docker

```bash
git clone https://github.com/sc-likes-to-code/coursework-assignment-platform.git
cd coursework-assignment-platform
docker compose up --build
```

Open http://localhost:8080. Tables and demo data are created on first start.

### Option B: development servers with hot reload

```bash
# 1. Database (from the repository root)
docker compose up -d db

# 2. Backend
cd backend
cp .env.example .env      # then set JWT_SECRET to a long random string
npm install
npm run migrate           # create the tables; safe to run again
npm run seed              # load the demo data once
npm run dev               # http://localhost:4000

# 3. Frontend, in a second terminal
cd frontend
npm install
npm run dev               # http://localhost:5173, with /api proxied to the backend
```

### Environment variables

| Where | Variable | Purpose |
|---|---|---|
| backend | `DATABASE_URL` | Postgres connection string |
| backend | `JWT_SECRET` | Signing key, at least 16 characters |
| backend | `JWT_EXPIRES_IN` | Session length, default `7d` |
| backend | `CORS_ORIGIN` | Allowed site, comma-separated for several |
| backend | `DB_SSL` | `true` for hosted Postgres |
| backend | `PORT` | Default `4000` |
| frontend | `VITE_API_URL` | API base URL in production. Leave empty locally. |

---

## 4. Screens

### Signing in

| Log in | Error feedback | Register with a role |
|---|---|---|
| <img src="docs/screenshots/login.png" alt="Login page"> | <img src="docs/screenshots/login-error.png" alt="Login page showing an incorrect password error"> | <img src="docs/screenshots/register.png" alt="Registration page with inline validation errors"> |

### Student: from course to acknowledged

| Course page | Leader: can acknowledge | Member: waits for the leader |
|---|---|---|
| <img src="docs/screenshots/student-course.png" alt="Course page listing assignments beside the student's group"> | <img src="docs/screenshots/assignment-leader.png" alt="Assignment page with the acknowledge button"> | <img src="docs/screenshots/assignment-member.png" alt="Assignment page telling a member to wait for the leader"> |

| Acknowledged | What members then see | My groups |
|---|---|---|
| <img src="docs/screenshots/acknowledged-seal.png" alt="Received seal after acknowledging"> | <img src="docs/screenshots/assignment-acknowledged.png" alt="Completed group assignment with a check beside every member"> | <img src="docs/screenshots/student-groups.png" alt="Groups page"> |

### Professor

| Dashboard | Course | New assignment |
|---|---|---|
| <img src="docs/screenshots/professor-dashboard.png" alt="Professor dashboard with submission breakdowns"> | <img src="docs/screenshots/professor-course.png" alt="Course page with assignments and join code"> | <img src="docs/screenshots/professor-new-assignment.png" alt="Assignment form with individual or group choice"> |

| Submissions | Filtered by status |
|---|---|
| <img src="docs/screenshots/professor-submissions.png" alt="Submission table for every student"> | <img src="docs/screenshots/professor-filter.png" alt="Submission table filtered to not submitted"> |

### Phone

<img src="docs/screenshots/mobile-dashboard.png" width="30%" alt="Student dashboard on a phone"> <img src="docs/screenshots/mobile-assignment.png" width="30%" alt="Assignment page on a phone"> <img src="docs/screenshots/mobile-professor.png" width="30%" alt="Professor dashboard on a phone">

---

## 5. Component structure

```mermaid
flowchart TD
  Main["main.jsx"] --> Providers["ThemeProvider / ToastProvider / AuthProvider"]
  Providers --> App["App routes"]
  App --> Guest["GuestOnly"] --> Auth["LoginPage, RegisterPage"]
  App --> Role["RequireRole"] --> Layout["Layout: sidebar and mobile menu"]
  Layout --> S["Student pages"]
  Layout --> P["Professor pages"]
  S --> S1["Dashboard"] & S2["Course"] & S3["Assignment"] & S4["Groups"]
  P --> P1["Dashboard"] & P2["Course"] & P3["Assignment + submissions"] & P4["Assignment form"]
  S2 & S4 --> GP["GroupPanel"]
  S3 --> Seal["Seal"]
  S & P & Auth --> UI["ui.jsx: Field, StatusBadge, ProgressBar, StatusBreakdown, Modal, ..."]
  S & P --> Async["useAsync"] --> Api["lib/api.js"]
  Auth --> Form["useForm"]
  Api --> Server["Express API"]
```

```
frontend/src
├── pages/        one folder per role, plus AuthPages
├── components/   shared UI kit, layout, route guards, group panel
├── context/      session and theme
└── lib/          API client, useForm, useAsync, formatting

backend/src
├── routes/       URLs, role checks and validation
├── controllers/  one per resource
├── services/     course access checks and group queries
├── middleware/   JWT, validation, errors
└── db/           schema, pool, migrate, seed
```

- **`useForm`** holds values, validates, and puts API errors on the field they belong to.
- **`useAsync`** loads data, ignores outdated responses, and can refresh in the background.
- **`GET /assignments/:id`** returns `permissions`, so the page never works out for itself who may acknowledge.

---

## 6. Database

The brief describes *collections*, and asks for PostgreSQL. Each collection is a table, and references are foreign keys.

```mermaid
erDiagram
  users ||--o| students : "is a"
  users ||--o| professors : "is a"
  professors ||--o{ courses : teaches
  courses ||--o{ enrollments : has
  students ||--o{ enrollments : joins
  courses ||--o{ assignments : contains
  courses ||--o{ groups : has
  groups ||--|{ group_members : has
  enrollments ||--o| group_members : "at most one per course"
  assignments ||--o{ submissions : receives
  students |o--o{ submissions : "owns individual"
  groups |o--o{ submissions : "owns group"
```

**How acknowledgment reaches the whole group.** A group has *one* submission row per assignment, and every member reads
that row. There is nothing to copy to each member, so two members can never see different states.

**Rules the database enforces itself**

| Rule | How |
|---|---|
| A submission belongs to one student *or* one group | `CHECK (num_nonnulls(student_id, group_id) = 1)` |
| One submission per student or group per assignment | Unique constraints |
| One group per student per course | `UNIQUE (course_id, student_id)` on `group_members` |
| Group members are enrolled in that course | Composite foreign key to `enrollments` |
| A group's leader is one of its members | Deferred foreign key from `groups` to `group_members` |

**One source of status.** The `student_assignment_status` view works out the status of every assignment for every
enrolled student, whether it was submitted alone or by a group. Every dashboard, list and filter reads from it.

---

## 7. API

Base path `/api`. Everything except register, login and health needs `Authorization: Bearer <token>`.
Errors look like `{ "error": "message", "details": [{ "path": "email", "message": "..." }] }`.

| Method | Path | Who | What it does |
|---|---|---|---|
| POST | `/auth/register` | anyone | Create a student or professor account |
| POST | `/auth/login` | anyone | Returns `{ user, token, redirectTo }` |
| GET | `/auth/me` | signed in | Current user and landing page |
| GET | `/courses` | both | Student: enrolled courses with progress. Professor: courses taught with student count and statuses. |
| POST | `/courses` | professor | Create a course and its join code |
| POST | `/courses/join` | student | Join with a code |
| GET | `/courses/:id` | both | Course with assignments. Students also get their statuses and group. |
| GET | `/courses/:id/people` | professor | Students with progress, and groups |
| POST | `/courses/:id/assignments` | professor | Create an assignment |
| GET | `/assignments/:id` | both | Assignment. Students also get their submission, group and permissions. |
| PUT, DELETE | `/assignments/:id` | professor | Edit or delete |
| GET | `/assignments/:id/submissions?status=` | professor | Every student's status. Filter: `not_submitted`, `submitted`, `acknowledged`. |
| PUT | `/assignments/:id/submission` | student | Submit, or replace the link until it is acknowledged |
| POST | `/assignments/:id/submission/acknowledge` | student | Final. Group work: leader only. |
| POST | `/courses/:id/groups` | student | Create a group and lead it |
| GET | `/groups` | student | My groups |
| POST | `/groups/:id/members` | leader | Add a classmate by email |
| DELETE | `/groups/:id/members/:studentId` | leader or self | Remove a member, or leave |
| PUT | `/groups/:id/leader` | leader | Hand over leadership |

**Security.** Passwords are hashed with bcrypt. The user is reloaded on every request, so a deleted account stops working
at once. Someone else's course or assignment answers `404`, so ids can't be probed. Login and register are rate limited.
SQL is always parameterised.

---

## 8. Tests

```bash
docker compose up -d db
cd backend && npm test
```

Thirteen API tests run against a real Postgres database. They cover sign-in and field errors, role and ownership checks,
course joining, assignment editing, the individual and group submission flows, leader-only acknowledgment, member
locking, status filters, and the database constraints above.

---

## 9. Deployment

Two Vercel projects and a Neon Postgres database, all on free plans.

| Part | Root folder | Settings |
|---|---|---|
| Frontend | `frontend` | `VITE_API_URL` |
| API | `backend` | `DATABASE_URL`, `DB_SSL=true`, `JWT_SECRET`, `CORS_ORIGIN` |

The API runs as one serverless function in Singapore, next to the database. To set up a new database, run
`npm run migrate` and `npm run seed` once with its `DATABASE_URL`.
