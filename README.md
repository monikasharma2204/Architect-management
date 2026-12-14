# Aditya Constructions

Three separate apps, each in its own folder with its own `package.json`:

| Folder | App | Local address |
| --- | --- | --- |
| `Portfolio` | Public website | http://localhost:5173 |
| `admin` | Admin app | http://localhost:5174 (sign-in at `/login`) |
| `Server` | API + PostgreSQL | http://localhost:4000/api/v1 |

This folder's `package.json` only starts them together.

## First time

```bash
npm run setup                # installs packages in all three apps and creates the local settings files
                             # now open Server\.env and put your PostgreSQL password in DATABASE_URL
npm run setup:db             # tables, permissions, built-in roles
npm run admin:create         # first Principal Admin
```

## Every day

```bash
npm run dev                  # website, Admin app and Server together (Ctrl+C stops all three)
                             # installs any app that is missing its packages first
```

Website → Project Login → Admin opens the Admin sign-in page; after signing in you land on the dashboard.

## Addresses (local and live)

No address is written in the app code. Each app reads it from its environment. The local files are created by
`npm run setup:env` (it also runs before `npm run dev`) and are never overwritten:

| App | Local (`npm run dev`) | Live build |
| --- | --- | --- |
| Portfolio | `.env.development`: `VITE_ADMIN_APP_URL` | `.env.production` or hosting settings |
| admin | `.env.development`: `VITE_API_BASE_URL`, `VITE_WEBSITE_URL` | `.env.production` or hosting settings |
| Server | `.env`: `CORS_ORIGINS` (the Admin app's address) | `.env` on the server |

Example live set-up: website `https://adityaconstructions.com`, Admin `https://admin.adityaconstructions.com`,
API `https://api.adityaconstructions.com`. Keep the Admin app and API on subdomains of the same domain so the
sign-in cookie keeps working.
