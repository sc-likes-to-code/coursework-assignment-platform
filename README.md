<div align="center">

<img src="frontend/public/favicon.svg" alt="Coursework logo" width="72" height="72">

# Coursework

**Student, Group & Assignment Management System**

Students form groups and confirm group submissions in two deliberate steps.<br>
Professors publish assignments and see exactly who has, and hasn't, handed in.

![React](https://img.shields.io/badge/React_19-20232a?logo=react&logoColor=61dafb)
![Tailwind](https://img.shields.io/badge/Tailwind_v4-0f172a?logo=tailwindcss&logoColor=38bdf8)
![Node](https://img.shields.io/badge/Node.js_+_Express-1a2b1a?logo=nodedotjs&logoColor=7fc45b)
![Postgres](https://img.shields.io/badge/PostgreSQL_16-1c2b3d?logo=postgresql&logoColor=6ea8d9)
![Docker](https://img.shields.io/badge/Docker-0d2a45?logo=docker&logoColor=2496ed)
![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white)

<img src="docs/screenshots/student-assignments-light.png" alt="Student assignments view in light mode" width="49%"> <img src="docs/screenshots/admin-overview-dark.png" alt="Professor overview in dark mode" width="49%">

</div>

---

## Contents

1. [Overview](#1-overview)
2. [Setup and run](#2-setup-and-run)
3. [API endpoints](#3-api-endpoints)
4. [Database schema and relationships](#4-database-schema-and-relationships)
5. [Architecture overview](#5-architecture-overview)
6. [Key design and deployment decisions](#6-key-design-and-deployment-decisions)
7. [Testing](#7-testing)
8. [Screenshots](#8-screenshots)

| | Link |
|---|---|
| Live app | https://sga-web-zeta.vercel.app |
| Live API health check | https://sga-api-eta.vercel.app/api/health |
| Demo video | https://drive.google.com/file/d/1zlT_hdFy1qxedikw_FGXMn9gj9zVwhoF/view?usp=sharing |
| Repository | https://github.com/sc-likes-to-code/student-group-assignment-system |

---

## 1. Overview

Coursework replaces the usual spreadsheet-and-email routine of collecting group coursework. It has two roles.

**Students** can:

- Register and log in.
- Create groups and add members by **email or student ID**.
- See every assignment that applies to their group, with its description, due date and **OneDrive link**.
- Confirm a submission through a **two-step flow**: declare "Yes, I have submitted", then confirm. Confirmation is final and ends with a "RECEIVED" seal.
- Follow **visual progress** per group (confirmed out of total, with a progress bar).

**Professors (admins)** can:

- Create, edit, view and delete assignments (title, description, due date, OneDrive link).
- Assign to **all students** or to **specific groups**.
- Track progress **by group** and **by student**, per assignment.
- Read analytics: overall completion percentage, confirmed, pending and outstanding counts, and a per-assignment breakdown chart.

**Highlights**

- Server-enforced rules. The two-step confirmation, role checks and group membership checks live in the API, not just the UI.
- A "Coursework" design system with light and dark themes. The theme switch is a circular reveal from the toggle button, and every animation respects `prefers-reduced-motion`.
- Responsive from a 390px phone to a wide desktop, with a drawer navigation on small screens.
- Seven end-to-end API tests, a one-command Docker stack, and a free Vercel deployment path.

---

## 2. Setup and run

### Prerequisites

- Node.js 22 or newer
- Docker (for PostgreSQL, or for the full stack)

### Option A: everything in Docker (quickest)

```bash
docker compose up --build
```

| Service | URL |
|---|---|
| Web (React via nginx, proxies `/api`) | http://localhost:8080 |
| API | http://localhost:4000 |
| PostgreSQL | `localhost:5433` (user, password and database are all `sga`) |

The API container applies the schema and creates the professor account on start.

> Default professor login: `professor@example.com` / `ChangeMe123!`. Override with `ADMIN_EMAIL` and `ADMIN_PASSWORD` in your shell before `docker compose up`.

### Option B: local development (hot reload)

```bash
# 1. Database only
docker compose up -d db

# 2. API
cd backend
cp .env.example .env          # set JWT_SECRET to a long random string
npm install
npm run migrate               # create tables (safe to re-run)
npm run seed                  # create the professor account from ADMIN_* variables
npm run dev                   # http://localhost:4000

# 3. Frontend (new terminal)
cd frontend
npm install
npm run dev                   # http://localhost:5173, /api is proxied to :4000
```

Students sign up from the register page. **Admins are never created through the public API**; they come only from `npm run seed`.

### Environment variables

**Backend** (`backend/.env`)

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | Postgres connection string |
| `JWT_SECRET` | yes | Signing key, at least 16 characters |
| `JWT_EXPIRES_IN` | no | Token lifetime, default `7d` |
| `CORS_ORIGIN` | no | Allowed browser origin |
| `DB_SSL` | no | `true` for hosted Postgres that needs TLS (Neon) |
| `PORT` | no | Default `4000` |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | seed only | The professor account |

**Frontend** (`frontend/.env`)

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | API base, for example `https://your-api.vercel.app/api`. Defaults to `/api`. |

### Scripts

| Where | Command | Does |
|---|---|---|
| `backend` | `npm run dev` / `start` | Run the API with or without file watching |
| `backend` | `npm run migrate` | Apply `src/db/schema.sql` (idempotent) |
| `backend` | `npm run seed` | Create the professor account |
| `backend` | `npm test` | End-to-end API tests |
| `frontend` | `npm run dev` / `build` / `preview` | Vite dev server, production build, preview |

---

## 3. API endpoints

Base path: `/api`. Protected routes expect `Authorization: Bearer <jwt>`. Bodies are validated with Zod, and errors return `{ "error": "message" }`.

### Auth

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/auth/register` | public | Create a **student** account. Any `role` in the body is ignored. |
| POST | `/auth/login` | public | Returns `{ token, user }`. One generic error for a wrong email or password. |
| GET | `/auth/me` | any user | The current user |

### Groups (students)

| Method | Path | Description |
|---|---|---|
| GET | `/groups` | Groups I belong to, with members |
| POST | `/groups` | Create a group (I become the first member) |
| GET | `/groups/:id` | One group (members only) |
| POST | `/groups/:id/members` | Add a member by `email` or by `studentId` (the student's user ID, a UUID) |
| DELETE | `/groups/:id/members/:userId` | Remove a member. A group left empty is deleted. |

### Assignments

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/assignments` | any user | Admin: all, with counts. Student: those that apply to my groups, with submission status. |
| GET | `/assignments/:id` | any user | One assignment |
| POST | `/assignments` | admin | Create (`assignToAll` or `groupIds`) |
| PUT | `/assignments/:id` | admin | Edit |
| DELETE | `/assignments/:id` | admin | Delete |
| POST | `/assignments/:id/submission/request` | student | **Step 1.** Body `{ groupId }`. Creates a `pending` submission. |
| POST | `/assignments/:id/submission/confirm` | student | **Step 2.** Body `{ groupId }`. Makes it `confirmed`, which is final. |
| DELETE | `/assignments/:id/submission` | student | Cancel a `pending` submission only |

### Admin

| Method | Path | Description |
|---|---|---|
| GET | `/admin/analytics` | Totals (confirmed, pending, outstanding, completion %) and a per-assignment breakdown |
| GET | `/admin/groups` | Group-wise progress |
| GET | `/admin/students` | Student-wise progress |
| GET | `/admin/assignments/:id/tracking` | Per-group and per-student status for one assignment |

### Misc

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Liveness check |

<details>
<summary>Example: the two-step submission</summary>

```bash
# Step 1: declare
curl -X POST $API/assignments/$ID/submission/request \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"groupId":"<group-uuid>"}'
# -> { "status": "pending", ... }

# Step 2: confirm (final)
curl -X POST $API/assignments/$ID/submission/confirm \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"groupId":"<group-uuid>"}'
# -> { "status": "confirmed", "late": false, ... }
```

Calling `confirm` without a prior `request`, by a non-member, or for an assignment that doesn't apply to the group, is rejected.
</details>

---

## 4. Database schema and relationships

PostgreSQL 16. Primary keys are UUIDs (`pgcrypto`). The schema is idempotent and lives in [`backend/src/db/schema.sql`](backend/src/db/schema.sql).

```mermaid
erDiagram
    USERS ||--o{ GROUP_MEMBERS : "joins"
    GROUPS ||--o{ GROUP_MEMBERS : "has"
    USERS ||--o{ ASSIGNMENTS : "creates (admin)"
    ASSIGNMENTS ||--o{ ASSIGNMENT_GROUPS : "targets"
    GROUPS ||--o{ ASSIGNMENT_GROUPS : "targeted by"
    ASSIGNMENTS ||--o{ SUBMISSIONS : "receives"
    GROUPS ||--o{ SUBMISSIONS : "makes"
    USERS ||--o{ SUBMISSIONS : "requests / confirms"

    USERS {
        uuid id PK
        text name
        text email UK "unique on lower(email)"
        text password_hash
        enum role "student | admin"
        timestamptz created_at
    }
    GROUPS {
        uuid id PK
        text name UK "unique on lower(name)"
        uuid created_by FK
    }
    GROUP_MEMBERS {
        uuid group_id PK,FK
        uuid user_id PK,FK
    }
    ASSIGNMENTS {
        uuid id PK
        text title
        text description
        timestamptz due_date
        text onedrive_link
        bool assign_to_all
        uuid created_by FK
    }
    ASSIGNMENT_GROUPS {
        uuid assignment_id PK,FK
        uuid group_id PK,FK
    }
    SUBMISSIONS {
        uuid id PK
        uuid assignment_id FK
        uuid group_id FK
        enum status "pending | confirmed"
        uuid requested_by FK
        uuid confirmed_by FK
        timestamptz confirmed_at
    }
```

**Relationships in words**

- **Users to groups** is many-to-many through `group_members`, whose composite key stops a person joining the same group twice.
- **Assignments to groups** is decided by `assign_to_all`. When it is true every group gets the assignment. When it is false, only the groups listed in `assignment_groups` do. One shared SQL fragment (`APPLIES`, in `progressService.js`) encodes this rule, so students' lists, admin tracking and the submission guards can't disagree.
- **Submissions** belong to an *(assignment, group)* pair. `UNIQUE (assignment_id, group_id)` guarantees one submission per group per assignment.
- **Late** is derived, not stored: `confirmed_at > due_date`.

---

## 5. Architecture overview

```mermaid
flowchart LR
    subgraph Browser
      SPA["React SPA<br/>Tailwind v4 · React Router<br/>Recharts"]
    end
    subgraph API["Express API"]
      MW["helmet · CORS · rate limit<br/>JWT authenticate · requireRole<br/>Zod validate"]
      CT["Controllers<br/>auth · group · assignment · admin"]
      SV["progressService<br/>(shared APPLIES rule)"]
    end
    DB[("PostgreSQL")]

    SPA -- "HTTPS + Bearer JWT" --> MW --> CT --> SV --> DB
    CT --> DB
```

**Layers**

| Layer | Responsibility |
|---|---|
| `frontend/src/pages` | Route-level screens, split into `student/` and `admin/` |
| `frontend/src/components` | Shared UI kit (`ui.jsx`), layout shell, toasts, modals, the `Seal` |
| `frontend/src/context` | Auth and theme state |
| `frontend/src/lib/api.js` | One fetch wrapper: base URL, bearer token, 401 handling |
| `backend/src/routes` | URL to middleware to controller wiring |
| `backend/src/middleware` | `authenticate`, `requireRole`, `validate`, error handler |
| `backend/src/controllers` | Request handling and queries |
| `backend/src/services` | Cross-cutting SQL such as progress calculation |
| `backend/src/db` | Pool, migration runner, seed, `schema.sql` |

**Submission flow**

```mermaid
sequenceDiagram
    actor S as Student
    participant UI as React modal
    participant API as Express API
    participant DB as PostgreSQL

    S->>UI: Mark as submitted
    UI->>S: "Have you submitted your work?"
    S->>UI: Yes, I have submitted
    UI->>API: POST /submission/request
    API->>DB: member? assignment applies? insert pending
    UI->>S: Confirm step
    S->>UI: Confirm
    UI->>API: POST /submission/confirm
    API->>DB: pending to confirmed (+ who, when)
    API-->>UI: confirmed, late flag
    UI->>S: Seal stamps "RECEIVED"
```

---

## 6. Key design and deployment decisions

**Security and correctness**

- **Admins are provisioned, never registered.** Public sign-up can only produce students, so there is no role-escalation path. The professor is created by `npm run seed`.
- **The token is not the source of truth.** `authenticate` reloads the user from the database on every request, so a deleted user or changed role takes effect immediately.
- **Confirmation is enforced server-side.** The UI's two steps map to two endpoints. Confirming requires an existing `pending` row, and `confirmed` is terminal. Only members of the group can act, and only on assignments that apply to it.
- **Submission is per group, not per student.** The brief frames the work as group coursework, so one confirmed row covers everyone in the group. Admin student-wise tracking derives each student's status from their group.
- **Hardening basics:** bcrypt password hashes, `helmet`, a CORS allow-list, a 100kb body limit, rate limiting on `/auth`, parameterised SQL only, and one generic login error so accounts can't be enumerated.

**Product and UX**

- **Deliberately academic design.** An Oxford-blue accent, serif headings (Source Serif 4), a calm paper-and-ink palette, ruled ledger rows instead of a wall of identical cards, and status shown as icon plus text rather than coloured pills.
- **One signature moment.** The registrar's seal stamps in after the final confirmation. Everything else stays quiet.
- **Motion with rules.** Only `transform` and `opacity` animate, with short, consistent durations. Reduced-motion users get no animation. The light/dark switch uses the View Transitions API, with a plain cross-fade fallback.
- **No flash of the wrong theme.** A tiny inline script sets the theme before first paint, from the saved choice or the system preference.
- **Real dialogs, not `alert()`.** Confirmations, toasts and errors are all styled and keyboard-accessible.

**Deployment (everything on the free tier)**

- **Vercel for both halves.** The frontend deploys as a static Vite build with an SPA rewrite (`frontend/vercel.json`). The API deploys as a single serverless function that exports the Express app (`backend/api/index.js`), with every path rewritten to it (`backend/vercel.json`).
- **Neon Postgres** through the Vercel Marketplace on the free plan. `DB_SSL=true` enables TLS, and `npm run migrate` and `npm run seed` run once against it from a local machine.
- **Environment on Vercel.** API: `DATABASE_URL`, `DB_SSL`, `JWT_SECRET`, `CORS_ORIGIN`. Frontend: `VITE_API_URL`.
- **Docker is for local parity.** `docker compose up` gives a production-like stack: nginx serves the build and proxies `/api`, so the browser sees a single origin and CORS is a non-issue.
- **A host port of 5433** for Postgres avoids clashing with a locally installed Postgres on 5432.

---

## 7. Testing

```bash
docker compose up -d db
cd backend && npm test
```

Seven end-to-end tests run against a real database with `supertest`:

1. Auth: registration always creates a student, login works, duplicates and bad input are rejected
2. Authorisation: unauthenticated and wrong-role requests are blocked
3. Groups: create, add by email and by ID, duplicates, non-member access
4. Assignments: admin CRUD and validation
5. Submission: strict two-step confirmation, scoped to group membership and targeting
6. Progress: group progress reflects confirmed submissions
7. Admin: group-wise and student-wise tracking, and analytics

---

## 8. Screenshots

<details open>
<summary><b>Sign in</b></summary>

<img src="docs/screenshots/login-light.png" width="49%" alt="Login, light"> <img src="docs/screenshots/login-dark.png" width="49%" alt="Login, dark">
</details>

<details open>
<summary><b>Student</b></summary>

| Assignments | Groups |
|---|---|
| <img src="docs/screenshots/student-assignments-light.png" alt="Student assignments"> | <img src="docs/screenshots/student-groups-light.png" alt="Student groups"> |

| Step 1: declare | Step 2: confirm | Sealed |
|---|---|---|
| <img src="docs/screenshots/submit-step-1.png" alt="Submission step 1"> | <img src="docs/screenshots/submit-step-2.png" alt="Submission step 2"> | <img src="docs/screenshots/submit-seal.png" alt="Received seal"> |

Dark mode: <img src="docs/screenshots/student-assignments-dark.png" alt="Student assignments, dark">
</details>

<details open>
<summary><b>Professor</b></summary>

| Overview and analytics | Assignments |
|---|---|
| <img src="docs/screenshots/admin-overview-light.png" alt="Admin overview"> | <img src="docs/screenshots/admin-assignments.png" alt="Admin assignments"> |

| New assignment | Assignment tracking |
|---|---|
| <img src="docs/screenshots/admin-new-assignment.png" alt="New assignment"> | <img src="docs/screenshots/admin-tracking.png" alt="Tracking"> |

| Group-wise | Student-wise |
|---|---|
| <img src="docs/screenshots/admin-groups.png" alt="Groups"> | <img src="docs/screenshots/admin-students.png" alt="Students"> |
</details>

<details>
<summary><b>Mobile (390px)</b></summary>

<img src="docs/screenshots/mobile-student.png" width="30%" alt="Mobile student"> <img src="docs/screenshots/mobile-admin.png" width="30%" alt="Mobile admin">
</details>

---

## Project structure

```
.
├── backend/
│   ├── api/index.js            # Vercel entry (exports the Express app)
│   ├── src/
│   │   ├── app.js  server.js
│   │   ├── config/  db/  middleware/  routes/  controllers/  services/  utils/
│   ├── tests/flow.test.js
│   └── Dockerfile  vercel.json
├── frontend/
│   ├── src/
│   │   ├── pages/{student,admin}/  components/  context/  lib/
│   │   └── index.css           # design tokens, motion, themes
│   └── Dockerfile  nginx.conf  vercel.json
├── docs/screenshots/
└── docker-compose.yml
```
