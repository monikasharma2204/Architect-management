import { prisma } from '../src/config/db.js'

const DAY = 24 * 60 * 60 * 1000
const days = (n) => new Date(Date.now() + n * DAY)
const minutesAgo = (n) => new Date(Date.now() - n * 60 * 1000)

const PROJECTS = [
  { code: 'AC-101', name: 'Site A – Showroom', type: 'Commercial', status: 'active', health: 'on_track', progressPct: 72, city: 'Jaipur', state: 'Rajasthan', floors: 'G+2', startDate: days(-135), plannedEndDate: days(107) },
  { code: 'AC-102', name: 'Site B – Residence', type: 'Residential', status: 'active', health: 'at_risk', progressPct: 41, city: 'Jaipur', state: 'Rajasthan', floors: 'G+4', startDate: days(-121), plannedEndDate: days(137) },
  { code: 'AC-103', name: 'Site C – Industrial', type: 'Industrial', status: 'active', health: 'delayed', progressPct: 28, city: 'Udaipur', state: 'Rajasthan', floors: 'G+1', startDate: days(-104), plannedEndDate: days(76) },
  { code: 'AC-104', name: 'Site D – Retail', type: 'Retail', status: 'active', health: 'on_track', progressPct: 88, city: 'Ajmer', state: 'Rajasthan', floors: 'G+3', startDate: days(-147), plannedEndDate: days(18) },
  { code: 'AC-105', name: 'Site E – Office Fit-out', type: 'Commercial', status: 'planned', city: 'Jaipur', state: 'Rajasthan', floors: 'G+1', startDate: days(9), plannedEndDate: days(160) },
  { code: 'AC-106', name: 'Site F – Villa', type: 'Residential', status: 'planned', city: 'Kota', state: 'Rajasthan', floors: 'G+2', startDate: days(21), plannedEndDate: days(300) },
]

/** Sample data so the dashboard has something to show against a real database. Skips if already present. */
export async function seedDemo(admin) {
  if (await prisma.project.findUnique({ where: { code: 'AC-101' } })) return

  const p = {}
  for (const data of PROJECTS) {
    const project = await prisma.project.create({ data: { ...data, createdById: admin.id } })
    await prisma.projectMember.create({ data: { projectId: project.id, userId: admin.id } })
    p[data.code] = project
  }
  const A = p['AC-101'].id
  const B = p['AC-102'].id
  const C = p['AC-103'].id

  const task = (projectId, title, status, dueIn) =>
    prisma.task.create({ data: { projectId, title, status, dueDate: days(dueIn), createdById: admin.id } })
  await Promise.all([
    task(B, 'Complete ground floor wiring', 'in_progress', -3),
    task(C, 'MEP coordination – First floor', 'todo', -2),
    task(A, 'Submit revised ceiling drawings', 'in_progress', -4),
    task(B, 'Waterproofing of terrace', 'todo', -1),
    task(C, 'Shop drawing sign-off – Racks', 'in_review', -1),
    task(A, 'Install storefront glazing', 'in_review', 5),
    ...Array.from({ length: 18 }, (_, i) => task([A, B, C][i % 3], `Completed work item ${i + 1}`, 'done', -10)),
    ...Array.from({ length: 3 }, (_, i) => task([A, B, C][i % 3], `Upcoming work item ${i + 1}`, 'todo', 10)),
  ])

  const issue = (projectId, title, severity, raisedDaysAgo, status = 'open') =>
    prisma.issue.create({ data: { projectId, title, severity, status, raisedById: admin.id, raisedAt: days(-raisedDaysAgo) } })
  await Promise.all([
    issue(B, 'Water seepage in basement', 'high', 2),
    issue(A, 'HVAC duct clash with beam', 'medium', 3),
    issue(C, 'Material delivery delay (Tiles)', 'medium', 4),
    issue(A, 'Signage size confirmation', 'low', 6, 'resolved'),
  ])

  // A sample drawing waiting for review. It has no file (driveFileId is empty), so it cannot be opened.
  const plumbing = await prisma.discipline.findUnique({ where: { key: 'plumbing' } })
  const document = await prisma.document.create({
    data: { projectId: A, kind: 'drawing', category: 'drawing', title: 'Plumbing Layout', docNumber: 'P-101', docNumberKey: 'P-101', disciplineId: plumbing?.id, level: 'Basement', nextRevisionNo: 2, createdById: admin.id },
  })
  const revision = await prisma.documentRevision.create({
    data: { documentId: document.id, revisionNo: 1, revisionLabel: 'V1', status: 'under_review', uploadedById: admin.id, notes: 'Sample record without a file' },
  })
  await prisma.document.update({ where: { id: document.id }, data: { latestRevisionId: revision.id } })

  await prisma.approval.createMany({
    data: [
      { projectId: A, entityType: 'document_revision', entityId: revision.id, title: 'Drawing – P-101 Plumbing Layout (V1)', requestedById: admin.id },
      { projectId: C, entityType: 'purchase_order', entityId: crypto.randomUUID(), title: 'Purchase Order – PO-278', requestedById: admin.id },
      { projectId: B, entityType: 'material_request', entityId: crypto.randomUUID(), title: 'Material Request – Steel (12 MT)', requestedById: admin.id },
      { projectId: A, entityType: 'change_request', entityId: crypto.randomUUID(), title: 'Change Request – Wall Layout', requestedById: admin.id },
    ],
  })

  await prisma.activityLog.createMany({
    data: [
      { projectId: A, actorId: admin.id, action: 'drawing_uploaded', summary: '8 new drawings uploaded', createdAt: minutesAgo(3) },
      { projectId: A, actorId: admin.id, action: 'dsr_submitted', summary: 'DSR submitted', createdAt: minutesAgo(15) },
      { projectId: B, actorId: admin.id, action: 'manpower_updated', summary: 'Manpower updated', createdAt: minutesAgo(30) },
      { projectId: C, actorId: admin.id, action: 'issue_raised', summary: 'Issue raised (Electrical)', createdAt: minutesAgo(45) },
      { projectId: B, actorId: admin.id, action: 'task_completed', summary: 'Task completed: Plumbing line installation', createdAt: minutesAgo(240) },
    ],
  })

  await prisma.notification.createMany({
    data: [
      { userId: admin.id, projectId: A, type: 'approval_requested', title: 'Drawing awaiting review', body: 'Plumbing Layout (V8) – Site A', link: '/drawings' },
      { userId: admin.id, projectId: B, type: 'approval_requested', title: 'Material request', body: 'Steel (12 MT) – Site B', link: '/materials' },
    ],
  })
}
