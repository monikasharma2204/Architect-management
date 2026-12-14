import { prisma } from '../../config/db.js'
import { notFound } from '../../lib/httpError.js'

const contentSelect = {
  id: true,
  sectionKey: true,
  slug: true,
  title: true,
  body: true,
  status: true,
  sortOrder: true,
  publishedAt: true,
  updatedAt: true,
  media: { select: { id: true, driveFileId: true, url: true, altText: true, sortOrder: true }, orderBy: { sortOrder: 'asc' } },
}

/** Published content for the public Portfolio site. */
export function listPublished(section) {
  return prisma.portfolioContent.findMany({
    where: { status: 'published', deletedAt: null, ...(section ? { sectionKey: section } : {}) },
    select: { ...contentSelect, status: false },
    orderBy: [{ sectionKey: 'asc' }, { sortOrder: 'asc' }],
  })
}

export function listContent({ section, status }) {
  return prisma.portfolioContent.findMany({
    where: { deletedAt: null, ...(section ? { sectionKey: section } : {}), ...(status ? { status } : {}) },
    select: contentSelect,
    orderBy: [{ sectionKey: 'asc' }, { sortOrder: 'asc' }],
  })
}

export function createContent({ media, ...data }, actor) {
  return prisma.portfolioContent.create({
    data: {
      ...data,
      updatedById: actor.id,
      publishedAt: data.status === 'published' ? new Date() : null,
      media: { create: media },
    },
    select: contentSelect,
  })
}

export async function updateContent(id, { media, ...data }, actor) {
  const existing = await prisma.portfolioContent.findFirst({ where: { id, deletedAt: null } })
  if (!existing) throw notFound('Content not found')
  return prisma.portfolioContent.update({
    where: { id },
    data: {
      ...data,
      updatedById: actor.id,
      ...(data.status === 'published' && existing.status !== 'published' ? { publishedAt: new Date() } : {}),
      ...(media ? { media: { deleteMany: {}, create: media } } : {}),
    },
    select: contentSelect,
  })
}

export async function deleteContent(id) {
  const existing = await prisma.portfolioContent.findFirst({ where: { id, deletedAt: null } })
  if (!existing) throw notFound('Content not found')
  await prisma.portfolioContent.update({ where: { id }, data: { deletedAt: new Date() } })
}
