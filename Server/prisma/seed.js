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
import { CATALOGUE, PROJECT_ONLY_PERMISSIONS, RETIRED_PERMISSIONS } from '../src/config/catalogue.js'
import { DEFAULT_DESIGNATIONS, DEFAULT_DISCIPLINES, DEFAULT_ISSUE_STATUSES, DEFAULT_SETTINGS } from '../src/config/drawings.js'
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

/** Permission keys a built-in role starts with. Global roles never get project-only permissions. */
function templateKeys(definition, all) {
  let keys = definition.permissions === 'all' ? all.map((p) => p.key) : definition.permissions
  keys = keys.filter((key) => !(definition.exclude ?? []).includes(key))
  if (definition.scope === 'global') keys = keys.filter((key) => !PROJECT_ONLY_PERMISSIONS.includes(key))
  return keys
}

/** Moves roles and member overrides from a retired permission to its replacement, then removes it. */
async function retirePermissions() {
  for (const [oldKey, newKey] of Object.entries(RETIRED_PERMISSIONS)) {
    const old = await prisma.permission.findUnique({ where: { key: oldKey } })
    const replacement = await prisma.permission.findUnique({ where: { key: newKey } })
    if (!old || !replacement) continue
    const roles = await prisma.rolePermission.findMany({ where: { permissionId: old.id }, select: { roleId: true } })
    await prisma.rolePermission.createMany({ data: roles.map((r) => ({ roleId: r.roleId, permissionId: replacement.id })), skipDuplicates: true })
    const overrides = await prisma.projectMemberPermission.findMany({ where: { permissionId: old.id } })
    await prisma.projectMemberPermission.createMany({
      data: overrides.map((o) => ({ projectMemberId: o.projectMemberId, permissionId: replacement.id, effect: o.effect })),
      skipDuplicates: true,
    })
    await prisma.permission.delete({ where: { id: old.id } })
    console.log(`Replaced permission ${oldKey} with ${newKey}.`)
  }
  // Global roles must never hold project-only permissions.
  await prisma.rolePermission.deleteMany({ where: { permission: { key: { in: PROJECT_ONLY_PERMISSIONS } }, role: { scope: 'global' } } })
}

async function seedRoles() {
  const all = await prisma.permission.findMany({ select: { id: true, key: true } })
  const created = []
  for (const definition of SYSTEM_ROLES) {
    const existing = await prisma.role.findUnique({ where: { key: definition.key } })
    const keys = templateKeys(definition, all)
    const permissionIds = all.filter((p) => keys.includes(p.key)).map((p) => p.id)

    if (!existing) {
      const nameClash = await prisma.role.findUnique({ where: { name: definition.name } })
      if (nameClash) {
        console.warn(`Skipped built-in role "${definition.name}": a custom role already uses that name. Rename it and seed again.`)
        continue
      }
      const role = await prisma.role.create({
        data: {
          key: definition.key,
          name: definition.name,
          description: definition.description,
          scope: definition.scope,
          portal: definition.portal,
          defaultDisciplineAccess: definition.defaultDisciplineAccess ?? 'all',
          isSystem: true,
        },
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

const SEED_FLAG = 'seed.drawingsRules20261217'

/**
 * One-time update for installs created before the client confirmed the drawing rules (17 Dec 2026):
 * the built-in roles get the confirmed drawings permissions
 * (other modules' permissions are left as edited). Runs once; later edits in Roles are kept.
 */
async function applyDrawingRulesOnce() {
  if (await prisma.appSetting.findUnique({ where: { key: SEED_FLAG } })) return
  const all = await prisma.permission.findMany({ select: { id: true, key: true } })
  const drawingIds = all.filter((p) => p.key.startsWith('drawings.')).map((p) => p.id)
  for (const definition of SYSTEM_ROLES) {
    if (definition.key === PRINCIPAL_ADMIN) continue
    const role = await prisma.role.findUnique({ where: { key: definition.key } })
    if (!role) continue
    const wanted = all.filter((p) => p.key.startsWith('drawings.') && templateKeys(definition, all).includes(p.key)).map((p) => p.id)
    await prisma.$transaction([
      prisma.rolePermission.deleteMany({ where: { roleId: role.id, permissionId: { in: drawingIds.filter((id) => !wanted.includes(id)) } } }),
      prisma.rolePermission.createMany({ data: wanted.map((permissionId) => ({ roleId: role.id, permissionId })), skipDuplicates: true }),
      prisma.role.update({ where: { id: role.id }, data: { defaultDisciplineAccess: definition.defaultDisciplineAccess ?? 'all', description: definition.description } }),
    ])
  }
  await prisma.appSetting.create({ data: { key: SEED_FLAG, value: true } })
  console.log(`Applied the confirmed drawing permissions.`)
}

const PORTALS_FLAG = 'seed.portalsAttendance20261224'

/**
 * One-time update (24 Dec 2026): attendance permissions for Admin and Site Team, and a read-only
 * Contractor. Runs once; later edits in Roles are kept.
 */
async function applyPortalRulesOnce() {
  if (await prisma.appSetting.findUnique({ where: { key: PORTALS_FLAG } })) return
  const change = async (roleKey, { add = [], remove = [] }) => {
    const role = await prisma.role.findUnique({ where: { key: roleKey } })
    if (!role) return
    const added = await prisma.permission.findMany({ where: { key: { in: add } }, select: { id: true } })
    await prisma.rolePermission.createMany({ data: added.map((p) => ({ roleId: role.id, permissionId: p.id })), skipDuplicates: true })
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id, permission: { key: { in: remove } } } })
  }
  await change('admin', { add: ['manpower.attendance_view', 'manpower.attendance_manage', 'manpower.settings'] })
  await change('site_team', { add: ['manpower.attendance_self'] })
  await change('contractor', { remove: ['tasks.edit', 'issues.create'] })
  const contractor = SYSTEM_ROLES.find((r) => r.key === 'contractor')
  await prisma.role.updateMany({ where: { key: 'contractor' }, data: { description: contractor.description } })
  await prisma.appSetting.create({ data: { key: PORTALS_FLAG, value: true } })
  console.log('Applied the login portal and attendance permissions.')
}

/** Disciplines, consultant designations, issue statuses and settings: added when missing, never overwritten. */
async function seedDrawingLists() {
  for (const [sortOrder, d] of DEFAULT_DISCIPLINES.entries()) {
    const exists = await prisma.discipline.findFirst({ where: { OR: [{ key: d.key }, { name: d.name }, { code: d.code }] } })
    if (!exists) await prisma.discipline.create({ data: { ...d, sortOrder } })
  }
  const disciplines = await prisma.discipline.findMany({ select: { id: true, key: true } })
  for (const [sortOrder, d] of DEFAULT_DESIGNATIONS.entries()) {
    if (await prisma.consultantDesignation.findUnique({ where: { name: d.name } })) continue
    await prisma.consultantDesignation.create({
      data: {
        name: d.name,
        sortOrder,
        disciplines: { create: disciplines.filter((x) => d.disciplines.includes(x.key)).map((x) => ({ disciplineId: x.id })) },
      },
    })
  }
  for (const [sortOrder, st] of DEFAULT_ISSUE_STATUSES.entries()) {
    const exists = await prisma.drawingIssueStatus.findUnique({ where: { key: st.key } })
    if (!exists) await prisma.drawingIssueStatus.create({ data: { ...st, sortOrder } })
    else if (st.isSystem) await prisma.drawingIssueStatus.update({ where: { key: st.key }, data: { isSystem: true, isGfc: Boolean(st.isGfc), isActive: true } })
  }
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await prisma.appSetting.upsert({ where: { key }, update: {}, create: { key, value } })
  }
}

try {
  await seedCatalogue()
  await retirePermissions()
  await migrateLegacyAdministrator()
  const created = await seedRoles()
  await applyDrawingRulesOnce()
  await applyPortalRulesOnce()
  await seedDrawingLists()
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
