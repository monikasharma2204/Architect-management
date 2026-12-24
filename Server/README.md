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
  integrations/storage/        file storage: Google Drive, and an in-memory fake for tests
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

## Login portals

One sign-in backend (user name + password) serves five logins in the management app: `/login/admin`, `/login/architect`,
`/login/client`, `/login/site-team` and `/login/contractor`. The website's role cards link to them.

- Every role has a `portal` (Users & Access → Roles → *Login portal*). A person belongs to the portals of their
  company-wide roles and of their role on each project. `src/lib/portals.js` works this out.
- The Server refuses an account on a login it does not belong to, and only says so after the password was correct.
- A portal only chooses the screens. What a person can see or do is always decided by permissions on each request.
- Site Engineer, Site Supervisor and similar are project roles that open the Site Team portal, not extra portals.
- Consultants use the Architect portal. Contractors are read-only.

## Attendance

Employees mark their own attendance; it is self-reported and not proof of being on site.

- Who marks it: people whose project role holds `manpower.attendance_self` (Site Team at first). *Users & Access → Edit
  user → Marks own attendance* turns it on or off for one person, whatever the role.
- Date and time come from the Server, in the project's timezone. The database allows one record per person and day.
- Only the times are stored. Not marked, Absent, Weekly holiday and Check-out missing are worked out from the hours
  under *Manpower & Attendance → Working hours* (company default, or per project), see `attendance.rules.js`.
- Changing recorded times needs a correction request, approved by someone holding `manpower.attendance_manage`. Nobody
  decides their own. Old and new times stay in the request and the audit log.

After updating an existing installation run `npm run db:deploy` and `npm run db:seed` (the seed adds the new
permissions and makes the Contractor role read-only, once).

## Google Drive

Each project stores its files in one or more Google accounts, connected from the project page by the Principal Admin or
someone holding `projects.manage_storage` (OAuth with the `drive.file` scope only). New files go to the Primary; every
file keeps its `storageConnectionId` and is opened from that account. The refresh token is stored encrypted with `STORAGE_TOKEN_KEY` and never
reaches the browser; the database keeps only file metadata (Drive file id, size, checksums).
One-time setup: [GOOGLE_DRIVE_SETUP.md](../GOOGLE_DRIVE_SETUP.md).

### Uploads and malware

1. **Before any byte is sent**: extension allow-list (PDF, DWG, DXF, DOC, DOCX, XLS, XLSX, JPG, JPEG, PNG, WEBP),
   size limit (editable, 100 MB to start, capped by `UPLOAD_MAX_BYTES_CEILING`), permission, discipline and storage space.
2. **First chunk**: the file's first bytes must match its type (`matchesSignature` in `src/config/drawings.js`); a
   renamed file fails and its Drive upload is cancelled.
3. **After the last chunk**: Drive's reported size must equal the declared size before a drawing record is created.
4. **Stored files**: Google Drive scans files for viruses. A flagged file is refused on download (the Server never sends
   `acknowledgeAbuse`), with a clear message. Files are served with `X-Content-Type-Options: nosniff`, never inline
   unless they are PDF or images, and never through a public Drive link.
5. **Optional later step** (not installed, needs approval): a ClamAV scan of the first chunk(s) on the Server, or a
   scheduled scan of new Drive files. The upload pipeline has one place for it (`putChunk` in `uploads.service.js`).

## Tests and backups

- `npm test` runs the automated tests against a separate database: set `TEST_DATABASE_URL` (e.g.
  `postgresql://postgres:PASSWORD@localhost:5432/aditya_test`) first. Google Drive is replaced by an in-memory fake.
- `npm run db:backup` writes a compressed database copy to `backups/` (needs PostgreSQL's `pg_dump` on the PATH).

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
