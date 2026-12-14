# Aditya Constructions – Admin

Central admin dashboard (React 19 + Vite + Tailwind CSS 4). Uses the same brand tokens and fonts as `Portfolio`.

## Run

```bash
npm install
npm run dev        # http://localhost:5174
npm run build
npm run lint
```

The app talks to the Server (`../Server`, port 4000). The website's Project Login → Admin card opens this app's
sign-in page at `/login`; after signing in you land on the dashboard.

Addresses come from the environment, never from the code:

- `.env.development` (used by `npm run dev`) points to the local Server and website. It is created by
  `npm run setup:env` in the main folder.
- For a live build, create `.env.production` or set the same variables in the hosting provider; see `.env.example`.

`VITE_USE_MOCKS=true` shows sample dashboard data without the Server, in local development only. Builds always use
the real Server.

## How it is organised

| Folder | What lives there |
| --- | --- |
| `src/config/modules.js` | Module registry: sidebar items, routes and the permission each needs |
| `src/config/widgets.js` | Dashboard widget registry: order, width and required permission |
| `src/config/dashboard.js` | Labels, icons and links for stat cards, pending actions, activity types, health and severity badges |
| `src/features/auth` | Session loading (`GET /me`), `useSession().can()`, `<Can>`, route guard, sign-in and change-password screens |
| `src/features/users` | Users & Access: users (create, edit, approve, suspend, deactivate, reset password), roles and permissions, audit log |
| `src/features/projects` | Projects list, create/edit, archive/restore, project page with team, roles and per-member permissions; header project selector |
| `src/features/dashboard` | Dashboard page and one file per widget |
| `src/features/modules` | Generic placeholder page used by modules not built yet |
| `src/layouts` | Admin layout, sidebar (collapsible on desktop, drawer on mobile), header menus |
| `src/components` | Reusable UI (cards, buttons, badges, states), icons and the SVG donut chart |
| `src/services` | API calls. Dashboard services also have a mock implementation behind `VITE_USE_MOCKS` |
| `src/mocks` | Mock responses, in the same shape the Server returns |

## Permissions

Nothing is tied to a role name. The Server returns the user's permission keys (for example `drawings.view`,
`projects.create`) plus per-project grants and denials, and the UI only checks keys:

- Sidebar and routes: `permission` in `config/modules.js`
- Dashboard widgets: `permission` in `config/widgets.js`
- Buttons: `<Can permission="projects.create">…</Can>`

Hiding things in the UI is a convenience only; the Server checks every request.
To try it, remove a key from `src/mocks/session.js` and the matching module, widget or button disappears.

## Adding a module screen

1. Build the page under `src/features/<module>/`.
2. Register it in `PAGES` in `src/app/router.jsx` with the module's key.
3. Add its service in `src/services/`.
