import { prisma } from '../../config/db.js'
import { audit } from '../../lib/activity.js'
import { conflict, notFound } from '../../lib/httpError.js'

/**
 * The company-wide discipline list (holders of drawings.settings). Disciplines are never deleted,
 * because drawings refer to them: one that is no longer needed is switched off and leaves the forms.
 * A new discipline's Google Drive folder is created with its first upload.
 */
const select = { id: true, key: true, name: true, code: true, sortOrder: true, isActive: true }

async function assertFree({ name, code }, exceptId) {
  const clash = await prisma.discipline.findFirst({
    where: {
      ...(exceptId ? { id: { not: exceptId } } : {}),
      OR: [...(name ? [{ name: { equals: name, mode: 'insensitive' } }] : []), ...(code ? [{ code: { equals: code, mode: 'insensitive' } }] : [])],
    },
    select: { name: true, code: true, isActive: true },
  })
  if (!clash) return
  const what = name && clash.name.toLowerCase() === name.toLowerCase() ? `called ${clash.name}` : `with the code ${clash.code} (${clash.name})`
  throw conflict(`There is already a discipline ${what}.${clash.isActive ? '' : ' It is switched off; switch it on instead.'}`)
}

const taken = (error) => {
  if (error.code === 'P2002') throw conflict('That discipline name or code was just added by someone else.')
  throw error
}

/** Stable key from the name (used for the Drive folder), made unique with a number when needed. */
async function keyFor(name) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'discipline'
  const used = new Set((await prisma.discipline.findMany({ where: { key: { startsWith: base } }, select: { key: true } })).map((d) => d.key))
  let key = base
  for (let n = 2; used.has(key); n += 1) key = `${base}_${n}`
  return key
}

export async function createDiscipline(req, { name, code }) {
  await assertFree({ name, code })
  const key = await keyFor(name)
  return prisma
    .$transaction(async (tx) => {
      const last = await tx.discipline.aggregate({ _max: { sortOrder: true } })
      const row = await tx.discipline.create({ data: { key, name, code, sortOrder: (last._max.sortOrder ?? 0) + 1 }, select })
      await audit(req, { moduleKey: 'drawings', action: 'discipline.created', entityType: 'discipline', entityId: row.id, summary: `Discipline ${name} (${code}) added` }, tx)
      return row
    })
    .catch(taken)
}

export async function updateDiscipline(req, id, changes) {
  const before = await prisma.discipline.findUnique({ where: { id }, select })
  if (!before) throw notFound('Discipline not found')
  if (changes.name || changes.code) await assertFree(changes, id)
  return prisma
    .$transaction(async (tx) => {
      const row = await tx.discipline.update({ where: { id }, data: changes, select })
      const summary =
        changes.isActive != null && changes.isActive !== before.isActive ? `Discipline ${row.name} switched ${row.isActive ? 'on' : 'off'}` : `Discipline ${before.name} changed to ${row.name} (${row.code})`
      await audit(req, { moduleKey: 'drawings', action: 'discipline.updated', entityType: 'discipline', entityId: id, summary, metadata: { before, after: row } }, tx)
      return row
    })
    .catch(taken)
}
