/**
 * Creates the local settings files the first time, and never overwrites existing ones:
 *   Portfolio/.env.development  address of the Admin app
 *   admin/.env.development      addresses of the Server and the website
 *   Server/.env                 from Server/.env.example, with fresh random JWT secrets
 * Runs automatically before `npm run dev`. For live sites, see README.md ("Addresses").
 */
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

// Local addresses. Ports are fixed in each app (strictPort), so these stay valid.
const LOCAL = {
  website: 'http://localhost:5173',
  admin: 'http://localhost:5174',
  api: 'http://localhost:4000/api/v1',
}

const files = [
  {
    path: 'Portfolio/.env.development',
    content: `# Local settings for \`npm run dev\` (created by scripts/setup-env.mjs). No secrets.
VITE_ADMIN_APP_URL=${LOCAL.admin}
`,
  },
  {
    path: 'admin/.env.development',
    content: `# Local settings for \`npm run dev\` (created by scripts/setup-env.mjs). No secrets.
VITE_API_BASE_URL=${LOCAL.api}
VITE_WEBSITE_URL=${LOCAL.website}
# true = sample dashboard data without the Server (local demo only; ignored in builds).
VITE_USE_MOCKS=false
`,
  },
  {
    path: 'Server/.env',
    content: () => {
      const secret = () => randomBytes(48).toString('hex')
      return readFileSync(join(root, 'Server/.env.example'), 'utf8')
        .replace(/^JWT_ACCESS_SECRET=.*$/m, `JWT_ACCESS_SECRET=${secret()}`)
        .replace(/^JWT_REFRESH_SECRET=.*$/m, `JWT_REFRESH_SECRET=${secret()}`)
        .replace(/^CORS_ORIGINS=.*$/m, `CORS_ORIGINS=${LOCAL.admin}`)
    },
    note: 'Open Server/.env and put your PostgreSQL password in DATABASE_URL.',
  },
]

for (const file of files) {
  const target = join(root, file.path)
  if (existsSync(target)) continue
  writeFileSync(target, typeof file.content === 'function' ? file.content() : file.content)
  console.log(`Created ${file.path}${file.note ? `. ${file.note}` : ''}`)
}
