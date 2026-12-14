import { Router } from 'express'
import { created, noContent, ok } from '../../lib/respond.js'
import { authorize } from '../../middleware/authorize.js'
import { validate } from '../../middleware/validate.js'
import { contentParams, createContentSchema, listContentQuery, publicQuery, updateContentSchema } from './portfolio.schema.js'
import * as service from './portfolio.service.js'

/** Public, read-only: used by the Portfolio website. */
export const publicPortfolioRoutes = Router()
publicPortfolioRoutes.get('/', validate({ query: publicQuery }), async (req, res) =>
  ok(res, await service.listPublished(req.valid.query.section)),
)

/** Admin: Website Management module. */
export const portfolioContentRoutes = Router()
portfolioContentRoutes.get('/', authorize('website.view'), validate({ query: listContentQuery }), async (req, res) =>
  ok(res, await service.listContent(req.valid.query)),
)
portfolioContentRoutes.post('/', authorize('website.edit'), validate({ body: createContentSchema }), async (req, res) =>
  created(res, await service.createContent(req.valid.body, req.user)),
)
portfolioContentRoutes.patch('/:id', authorize('website.edit'), validate({ params: contentParams, body: updateContentSchema }), async (req, res) =>
  ok(res, await service.updateContent(req.valid.params.id, req.valid.body, req.user)),
)
portfolioContentRoutes.delete('/:id', authorize('website.edit'), validate({ params: contentParams }), async (req, res) => {
  await service.deleteContent(req.valid.params.id)
  noContent(res)
})
