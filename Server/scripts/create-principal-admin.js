/**
 * Creates the first Principal Admin account, or resets a Principal Admin's password (recovery).
 *
 *   npm run admin:create                    asks for name, e-mail, username and password
 *   npm run admin:create -- --reset-password asks for a Principal Admin's e-mail and a new password
 *
 * The password is typed (hidden) at the prompt, hashed with bcrypt, and never written to .env,
 * the terminal history or the logs. Run it on the server itself; it needs DATABASE_URL in .env.
 * Further Principal Admins and Admins are added from the Admin app by a Principal Admin.
 *
 * For automated setups only, ADMIN_NAME, ADMIN_EMAIL, ADMIN_USERNAME and ADMIN_PASSWORD
 * environment variables are used instead of prompts.
 */
import 'dotenv/config'
import readline from 'node:readline'
import { prisma } from '../src/config/db.js'
import { PRINCIPAL_ADMIN } from '../src/config/systemRoles.js'
import { logActivity } from '../src/lib/activity.js'
import { hashPassword, passwordProblem, PASSWORD_RULES } from '../src/lib/password.js'

const fromEnv = Boolean(process.env.ADMIN_PASSWORD)

function ask(question, { hidden = false } = {}) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true })
  if (hidden) {
    // Echo nothing while the password is typed.
    rl._writeToOutput = (text) => {
      if (text.includes(question)) rl.output.write(question)
    }
  }
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      if (hidden) rl.output.write('\n')
      rl.close()
      resolve(answer.trim())
    })
  })
}

async function askUntil(question, check, options) {
  for (;;) {
    const answer = await ask(question, options)
    const problem = check(answer)
    if (!problem) return answer
    console.log(`  ${problem}`)
  }
}

async function askPassword() {
  if (fromEnv) {
    const problem = passwordProblem(process.env.ADMIN_PASSWORD)
    if (problem) throw new Error(`ADMIN_PASSWORD: ${problem}`)
    return process.env.ADMIN_PASSWORD
  }
  console.log(`Password rules: ${PASSWORD_RULES}.`)
  for (;;) {
    const password = await askUntil('Password: ', passwordProblem, { hidden: true })
    const again = await ask('Repeat password: ', { hidden: true })
    if (password === again) return password
    console.log('  The passwords do not match. Try again.')
  }
}

const isEmail = (value) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? null : 'Enter a valid e-mail address')

async function create() {
  const role = await prisma.role.findUnique({ where: { key: PRINCIPAL_ADMIN } })
  if (!role) throw new Error('The Principal Admin role does not exist yet. Run `npm run db:seed` first.')

  const existing = await prisma.user.count({ where: { deletedAt: null, roles: { some: { roleId: role.id } } } })
  if (existing && !process.argv.includes('--additional')) {
    throw new Error(
      'A Principal Admin already exists. Add more administrators from the Admin app, or use `-- --reset-password` to recover access.',
    )
  }

  console.log('Create the Principal Admin account\n')
  const name = fromEnv ? process.env.ADMIN_NAME : await askUntil('Full name: ', (v) => (v.length >= 2 ? null : 'Enter at least 2 characters'))
  const email = (fromEnv ? process.env.ADMIN_EMAIL : await askUntil('E-mail: ', isEmail)).toLowerCase()
  if (isEmail(email)) throw new Error(isEmail(email))
  const usernameInput = fromEnv ? (process.env.ADMIN_USERNAME ?? '') : await ask('Username (optional, press Enter to skip): ')
  const username = usernameInput.toLowerCase() || null
  if (username && !/^[a-z0-9._-]{3,40}$/.test(username)) throw new Error('Username: use 3–40 letters, numbers, dots, dashes or underscores')

  const clash = await prisma.user.findFirst({ where: { OR: [{ email }, ...(username ? [{ username }] : [])] } })
  if (clash) throw new Error('An account with this e-mail or username already exists.')

  const password = await askPassword()
  const now = new Date()
  const user = await prisma.user.create({
    data: {
      name,
      email,
      username,
      passwordHash: await hashPassword(password),
      status: 'active',
      approvedAt: now,
      statusChangedAt: now,
      passwordChangedAt: now,
      roles: { create: [{ roleId: role.id }] },
    },
  })
  await logActivity({ actorId: user.id, moduleKey: 'users', action: 'principal_admin_created', entityType: 'user', entityId: user.id, summary: `Principal Admin created from the setup script: ${user.name}` })
  console.log(`\nDone. ${user.name} (${user.email}) can now sign in to the Admin app.`)
}

async function resetPassword() {
  const identifier = (fromEnv ? process.env.ADMIN_EMAIL : await ask('E-mail or username of the Principal Admin: ')).toLowerCase()
  const user = await prisma.user.findFirst({
    where: { deletedAt: null, OR: [{ email: identifier }, { username: identifier }], roles: { some: { role: { key: PRINCIPAL_ADMIN } } } },
  })
  if (!user) throw new Error('No Principal Admin with that e-mail or username.')
  const password = await askPassword()
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hashPassword(password),
      mustChangePassword: false,
      passwordChangedAt: new Date(),
      failedLoginCount: 0,
      lockedUntil: null,
      tokenVersion: { increment: 1 },
    },
  })
  await logActivity({ actorId: user.id, moduleKey: 'users', action: 'principal_admin_password_reset', entityType: 'user', entityId: user.id, summary: 'Password reset from the setup script' })
  console.log(`\nPassword updated for ${user.name}. All their sessions were signed out.`)
}

try {
  await (process.argv.includes('--reset-password') ? resetPassword() : create())
} catch (error) {
  console.error(`\n${error.message}`)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
