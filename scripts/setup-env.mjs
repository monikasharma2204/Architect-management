/**
 * Creates the local settings files the first time, and never overwrites existing ones:
 *   Portfolio/.env.development  address of the Admin app
 *   admin/.env.development      addresses of the Server and the website
 *   Server/.env                 from Server/.env.example, with fresh random secrets
 * Also adds settings introduced later (e.g. STORAGE_TOKEN_KEY) to an existing Server/.env,
 * without touching anything already there.
 * Runs automatically before `npm run dev`. For live sites, see README.md ("Addresses").
 */
import { randomBytes } from 'node:crypto'
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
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
        .replace(/^STORAGE_TOKEN_KEY=.*$/m, `STORAGE_TOKEN_KEY=${randomBytes(32).toString('hex')}`)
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

// Settings added after Server/.env was first created. Only missing or empty keys are filled in.
const serverEnv = join(root, 'Server/.env')
if (existsSync(serverEnv)) {
  const current = readFileSync(serverEnv, 'utf8')
  const isSet = (key) => new RegExp(`^${key}=\\S+`, 'm').test(current)
  const additions = []
  if (!isSet('STORAGE_TOKEN_KEY')) {
    additions.push('# Encrypts saved Google Drive sign-ins. Keep it secret; do not change it once projects are connected.')
    additions.push(`STORAGE_TOKEN_KEY=${randomBytes(32).toString('hex')}`)
  }
  if (!/^GOOGLE_OAUTH_REDIRECT_URI=/m.test(current)) {
    additions.push('# Google Drive sign-in (fill in from Google Cloud, see GOOGLE_DRIVE_SETUP.md)')
    additions.push('GOOGLE_OAUTH_CLIENT_ID=', 'GOOGLE_OAUTH_CLIENT_SECRET=', 'GOOGLE_OAUTH_REDIRECT_URI=http://localhost:4000/api/v1/storage/google/callback')
  }
  if (additions.length) {
    // An empty STORAGE_TOKEN_KEY= line from an older copy would hide the new one, so remove the empty one first.
    if (!isSet('STORAGE_TOKEN_KEY') && /^STORAGE_TOKEN_KEY=\s*$/m.test(current)) {
      writeFileSync(serverEnv, current.replace(/^STORAGE_TOKEN_KEY=\s*$/m, ''))
    }
    appendFileSync(serverEnv, `${current.endsWith('\n') ? '' : '\n'}\n${additions.join('\n')}\n`)
    console.log('Added new settings to Server/.env')
  }
}
