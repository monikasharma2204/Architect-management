# Aditya Constructions – Server

Common backend for Admin, Portfolio and the future Portal. Node.js + Express 5, PostgreSQL via Prisma 7.

## Why PostgreSQL

Users, roles, permissions, projects and memberships are tightly related, so foreign keys and transactions
matter more than a flexible document store. JSONB covers module-specific fields, and SQL aggregates
cover reports. Free managed hosting exists (Neon, Supabase, Render, AWS RDS).

## Setup

Requires Node 20.19+ and a PostgreSQL 14+ database.

```bash
npm install
cp .env.example .env          # set DATABASE_URL and two long random JWT secrets
npm run setup                 # applies migrations, generates the client, seeds modules, permissions and built-in roles
npm run admin:create          # creates the first Principal Admin (asks for name, e-mail and a hidden password)
npm run db:seed -- --demo     # optional: sample projects, tasks, issues and activity
npm run dev                   # http://localhost:4000/api/v1
```

Then start the Admin app (`admin/`, port 5174) and sign in, or sign in from the website at `/project-login/admin`.
Lost the Principal Admin password? `npm run admin:create -- --reset-password`.

During development, `npm run db:migrate` creates a new migration after you change `prisma/schema.prisma`.

## Structure

```
prisma/            schema.prisma, migrations, seed.js, seed-demo.js
src/
  app.js, server.js, routes.js
  config/          env (validated), db (Prisma client), catalogue (modules + permission actions), systemRoles
scripts/           create-principal-admin.js (first account, password recovery)
  middleware/      authenticate, authorize, validate (zod), errorHandler
  lib/             permissions resolver, adminGuard (Principal Admin rules), activity/audit logger, password rules, tokens, pagination, errors
  integrations/google-drive/   Drive service (placeholder with the final function names)
  modules/<name>/  <name>.routes.js, <name>.service.js, <name>.schema.js (+ controller where useful)
```

## Accounts and roles

- **Principal Admin** (built-in, `principal_admin`): every permission, always. Only a Principal Admin can create,
  change, suspend or deactivate Admins and Principal Admins, or edit the Admin role. The last active Principal Admin
  cannot be suspended, deactivated or demoted, and nobody can change their own status.
- **Admin** (built-in, `admin`): company-wide, starts with every permission; a Principal Admin can narrow it.
- **Architect, Client, Site Team, Contractor** (built-in project roles): apply only on projects the user is added to.
  Their permissions are starting templates (`src/config/systemRoles.js`) until the client confirms the final rules;
  edit them in the Admin app. Custom roles can be added the same way.
- **User lifecycle:** `pending` (created, waiting for approval) → `active` → `suspended` ↔ `active`, and any → `deactivated`
  (closed, history kept, can be reactivated). Users created by an admin get a temporary password and must change it at
  first sign-in. Five wrong passwords lock the account for 15 minutes; a password reset unlocks it.
- **Sign-in** accepts e-mail, username or mobile number with the password. Sign-in attempts are also rate-limited per IP.
- **Projects** can be archived: they become read-only for everyone, leave the dashboard and can be restored.
- **Document-level access:** each document is `open` (anyone with `drawings.view` on the project, minus users with a
  `deny` entry) or `restricted` (only listed users or project roles). Holders of `drawings.manage_access` manage it.
- **Audit log:** every sign-in, user, role, project, member and access change is written to `activity_logs` with the
  actor, IP address and before/after details, and is readable at `GET /audit-logs` with `audit.view`.

## Authorization

Every route under `/api/v1` except `/health`, `/auth/*` and `/public/*` needs a signed-in user, and each route
declares the permission it needs with `authorize('<module>.<action>')`.

Effective permissions = the user's global roles, plus their role on the project, plus project-level
allow overrides, minus project-level deny overrides (deny wins). Lists and the dashboard only return
projects the user is a member of, unless they hold `projects.view_all`. There is no hardcoded admin
bypass: the built-in Principal Admin role simply holds every permission. On an archived project only `.view`
permissions (and `projects.archive`, to restore it) remain.

To add permissions, add actions to `src/config/catalogue.js` and run `npm run db:seed` again.

## Dashboard rules (defaults until confirmed)

- Starting Soon: planned projects starting within `DASHBOARD_STARTING_SOON_DAYS` (30)
- Near Completion: active projects at `DASHBOARD_NEAR_COMPLETION_PCT` (85) percent or more

## Google Drive

Files will live in Drive (one folder per project, sub-folders per category); the database stores only
`driveFileId`, link, MIME type, size and checksum. Uploads go through the Server with a service account.
`src/integrations/google-drive` has the function names the rest of the code expects; until it is set up,
upload calls return `501 DRIVE_NOT_CONFIGURED`, and document endpoints accept an existing Drive file id.

## Endpoints

| Area | Endpoints |
| --- | --- |
| Auth | `POST /auth/login` (`identifier` + `password`), `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/change-password`, `GET /me` |
| Access | `GET /modules` |
| Roles | `GET/POST /roles`, `PATCH/DELETE /roles/:id`, `PUT /roles/:id/permissions` |
| Users | `GET/POST /users`, `GET /users/options`, `GET/PATCH /users/:id`, `PUT /users/:id/roles`, `POST /users/:id/{approve,suspend,reactivate,deactivate,reset-password}` |
| Projects | `GET/POST /projects` (`?archived=false\|true\|all`), `GET/PATCH /projects/:projectId`, `POST /projects/:projectId/{archive,restore}` |
| Members | `GET/POST /projects/:projectId/members`, `PATCH/DELETE …/members/:memberId`, `PUT …/members/:memberId/permissions` |
| Tasks | `GET/POST /projects/:projectId/tasks`, `PATCH /tasks/:id` |
| Issues | `GET/POST /projects/:projectId/issues`, `PATCH /issues/:id` |
| Documents | `GET/POST /projects/:projectId/documents`, `GET /documents/:id`, `GET/POST /documents/:id/revisions`, `GET/PUT /documents/:id/access` |
| Approvals | `GET /approvals`, `POST /approvals/:id/decision` |
| Notifications | `GET /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/read-all` |
| Activity | `GET /activity` (project feed), `GET /audit-logs` (full audit trail, filters and paging) |
| Dashboard | `GET /dashboard/{stats,progress,project-status,pending-approvals,pending-actions,today,alerts,overdue-tasks,open-issues}?projectId=` |
| Portfolio | `GET /public/portfolio` (public), `GET/POST/PATCH/DELETE /portfolio-content` |

Responses are `{ data, meta? }`; errors are `{ error: { code, message, details? } }`.
