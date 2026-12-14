/**
 * Seeds the access catalogue (modules + permissions) and the built-in roles.
 * Safe to run again: existing rows are updated, never duplicated, and role permissions you
 * edited in the Admin app are kept (only Principal Admin is re-synced to "every permission").
 *
 *   npm run db:seed            catalogue + built-in roles
 *   npm run db:seed -- --demo  also adds sample projects, tasks, issues and activity
 *                              (needs a Principal Admin: run `npm run admin:create` first)
 *
 * Accounts are NOT created here. Create the first Principal Admin with `npm run admin:create`.
 */
import 'dotenv/config'
import { prisma } from '../src/config/db.js'
import { CATALOGUE } from '../src/config/catalogue.js'
import { PRINCIPAL_ADMIN, SYSTEM_ROLES } from '../src/config/systemRoles.js'
import { seedDemo } from './seed-demo.js'

async function seedCatalogue() {
  for (const [index, module] of CATALOGUE.entries()) {
    const row = await prisma.appModule.upsert({
      where: { key: module.key },
      update: { name: module.name, sortOrder: index },
      create: { key: module.key, name: module.name, sortOrder: index },
    })
    for (const action of module.actions) {
      const key = `${module.key}.${action}`
      await prisma.permission.upsert({ where: { key }, update: {}, create: { key, action, moduleId: row.id } })
    }
  }
}

/** Earlier versions seeded one "Administrator" role; it becomes Principal Admin. */
async function migrateLegacyAdministrator() {
  const legacy = await prisma.role.findFirst({ where: { name: 'Administrator', key: null, isSystem: true } })
  const principal = await prisma.role.findUnique({ where: { key: PRINCIPAL_ADMIN } })
  if (legacy && !principal) {
    await prisma.role.update({ where: { id: legacy.id }, data: { key: PRINCIPAL_ADMIN, name: 'Principal Admin' } })
    console.log('Renamed the old "Administrator" role to "Principal Admin".')
  }
}

async function seedRoles() {
  const all = await prisma.permission.findMany({ select: { id: true, key: true } })
  const created = []
  for (const definition of SYSTEM_ROLES) {
    const existing = await prisma.role.findUnique({ where: { key: definition.key } })
    const keys = definition.permissions === 'all' ? all.map((p) => p.key) : definition.permissions
    const permissionIds = all.filter((p) => keys.includes(p.key)).map((p) => p.id)

    if (!existing) {
      const nameClash = await prisma.role.findUnique({ where: { name: definition.name } })
      if (nameClash) {
        console.warn(`Skipped built-in role "${definition.name}": a custom role already uses that name. Rename it and seed again.`)
        continue
      }
      const role = await prisma.role.create({
        data: { key: definition.key, name: definition.name, description: definition.description, scope: definition.scope, isSystem: true },
      })
      await prisma.rolePermission.createMany({ data: permissionIds.map((permissionId) => ({ roleId: role.id, permissionId })) })
      created.push(definition.name)
    } else if (definition.key === PRINCIPAL_ADMIN) {
      await prisma.rolePermission.createMany({
        data: permissionIds.map((permissionId) => ({ roleId: existing.id, permissionId })),
        skipDuplicates: true,
      })
    }
  }
  return created
}

try {
  await seedCatalogue()
  await migrateLegacyAdministrator()
  const created = await seedRoles()
  console.log(`Seeded ${CATALOGUE.length} modules. Built-in roles created: ${created.length ? created.join(', ') : 'none (already present)'}.`)

  if (process.argv.includes('--demo')) {
    const admin = await prisma.user.findFirst({
      where: { status: 'active', roles: { some: { role: { key: PRINCIPAL_ADMIN } } } },
      orderBy: { createdAt: 'asc' },
    })
    if (!admin) throw new Error('No Principal Admin yet. Run `npm run admin:create` first, then seed the demo data.')
    await seedDemo(admin)
    console.log('Added demo projects, tasks, issues, approvals and activity.')
  }

  const principals = await prisma.user.count({ where: { roles: { some: { role: { key: PRINCIPAL_ADMIN } } } } })
  if (!principals) console.log('Next: create the first Principal Admin with `npm run admin:create`.')
} catch (error) {
  console.error(error.message ?? error)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
