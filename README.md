# DevTrack

A task and issue tracker for small dev teams, with a live Kanban board.

**Live demo:** https://devtrack-alpha-neon.vercel.app
**Demo login:** demo@devtrack.dev / Demo12345

The API runs on a free tier, so the first request can take up to a minute.
Verification emails may land in spam.

## Features

- Signup and password reset with email OTP
- JWT access tokens and rotating refresh tokens
- Workspaces with owner, admin, member and viewer roles
- Projects and issues with assignee, priority, due date, points and labels
- Drag and drop Kanban board that updates live across users
- Version conflict detection when two people edit the same issue
- Activity history, comments, search, filters and a progress dashboard
- In-app notifications (a live bell) when you are assigned an issue or someone comments on yours

## Tech stack

React, Vite, Tailwind, TanStack Query, Node, Express, Prisma, PostgreSQL,
Socket.IO, Zod, Jest. Hosted on Vercel, Render and Neon.

## Architecture

~~~mermaid
flowchart LR
  Client[React app on Vercel] -->|REST| API[Express API on Render]
  API -->|Prisma| DB[(PostgreSQL on Neon)]
  API -->|Socket.IO change signal| Client
  API -->|HTTPS| Mail[Brevo email]
~~~

## Database

~~~mermaid
erDiagram
  USER ||--o{ WORKSPACE_MEMBER : joins
  WORKSPACE ||--o{ WORKSPACE_MEMBER : has
  WORKSPACE ||--o{ PROJECT : contains
  PROJECT ||--o{ ISSUE : contains
  WORKSPACE ||--o{ LABEL : has
  ISSUE ||--o{ ISSUE_LABEL : tagged
  LABEL ||--o{ ISSUE_LABEL : tags
  ISSUE ||--o{ COMMENT : has
  ISSUE ||--o{ ACTIVITY_LOG : records
  USER ||--o{ NOTIFICATION : receives
  USER ||--o{ ISSUE : "assigned or reported"
~~~

Issues, comments, labels, activity rows and notifications all carry `workspaceId`,
so scoping a query is a single WHERE clause that an index can serve.

## Design decisions

- **PostgreSQL over MongoDB:** the data is relational (workspaces, members, issues,
  labels) and needs transactions, foreign keys and unique constraints, for example
  the per-project issue numbers and the atomic activity log.

- **Workspace isolation:** every query is scoped by workspace. Outsiders get 404,
  so they cannot tell that a workspace exists.
- **Optimistic locking:** each issue has a version. A stale save gets 409 and the
  user chooses which changes to keep.
- **Atomic activity log:** the change and its log row are written in one transaction.
- **Password reset:** codes expire, have limited attempts and work once. A reset
  revokes existing sessions, and the reply never reveals whether an email is registered.
- **Writes go through REST:** sockets only tell clients to reload, so permissions
  are enforced in one place.
- **Email over HTTPS:** the free hosting tier blocks SMTP ports.

## Performance

Measured on a laptop with the API and PostgreSQL running locally.

Load test of the board endpoint (autocannon, 20 connections, 15 s, 30 issues).
The fix was to stop loading assignee and reporter, which the board does not use.

| | Before | After |
|---|---|---|
| Requests per second | 71 | 97 |
| Median latency | 276 ms | 192 ms |

EXPLAIN ANALYZE with 10,000 issues in one project:

- Filtered board query (100 rows): 0.96 ms, using the (projectId, number) index.
- Status count: 19.7 ms, using a sequential scan, because almost every row belongs
  to that project.

## Performance

Measured on a laptop with the API and PostgreSQL running locally.

Load test of the board endpoint (autocannon, 20 connections, 15 s, 30 issues).
The fix was to stop loading assignee and reporter, which the board does not use.

| | Before | After |
|---|---|---|
| Requests per second | 71 | 97 |
| Median latency | 276 ms | 192 ms |

EXPLAIN ANALYZE with 10,000 issues in one project:

- Filtered board query (100 rows): 0.96 ms, using the (projectId, number) index.
- Status count: 19.7 ms, using a sequential scan, because almost every row belongs
  to that project.

## Run locally

You need Node 20+ and Docker.

~~~bash
docker compose up -d
cd server && npm install
cp .env.example .env   # set DATABASE_URL, JWT secrets and CLIENT_ORIGIN
npx prisma migrate dev
npm run seed
npm run dev
~~~

In a second terminal:

~~~bash
cd client && npm install && npm run dev
~~~

## Tests

Jest and Supertest cover isolation, roles, version conflicts, atomic logging,
progress and password reset. Create a `devtrack_test` database and apply the
migrations to it, then run `npm test` in `server`. CI runs the tests and the
client build on every push.
