import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../../config/db.js'
import { notFound } from '../../lib/httpError.js'
import { noContent, ok } from '../../lib/respond.js'
import { validate } from '../../middleware/validate.js'

/** Users only ever see and change their own notifications. */
export const notificationsRoutes = Router()

const listQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  unreadOnly: z.stringbool().default(false),
})

notificationsRoutes.get('/', validate({ query: listQuery }), async (req, res) => {
  const { limit, unreadOnly } = req.valid.query
  const where = { userId: req.user.id, ...(unreadOnly ? { readAt: null } : {}) }
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, take: limit }),
    prisma.notification.count({ where: { userId: req.user.id, readAt: null } }),
  ])
  ok(
    res,
    items.map((n) => ({ id: n.id, title: n.title, body: n.body, at: n.createdAt, readAt: n.readAt, to: n.link, type: n.type })),
    { unread },
  )
})

notificationsRoutes.patch('/:id/read', validate({ params: z.object({ id: z.uuid() }) }), async (req, res) => {
  const { count } = await prisma.notification.updateMany({
    where: { id: req.valid.params.id, userId: req.user.id, readAt: null },
    data: { readAt: new Date() },
  })
  if (!count && !(await prisma.notification.findFirst({ where: { id: req.valid.params.id, userId: req.user.id } }))) {
    throw notFound('Notification not found')
  }
  noContent(res)
})

notificationsRoutes.post('/read-all', async (req, res) => {
  await prisma.notification.updateMany({ where: { userId: req.user.id, readAt: null }, data: { readAt: new Date() } })
  noContent(res)
})
