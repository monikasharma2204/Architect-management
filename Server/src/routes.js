import { Router } from 'express'
import { authenticate, requirePasswordCurrent } from './middleware/authenticate.js'
import { accessRoutes } from './modules/access/access.routes.js'
import { activityRoutes } from './modules/activity/activity.routes.js'
import { auditRoutes } from './modules/audit/audit.routes.js'
import { approvalsRoutes } from './modules/approvals/approvals.routes.js'
import { authRoutes, meRoutes } from './modules/auth/auth.routes.js'
import { dashboardRoutes } from './modules/dashboard/dashboard.routes.js'
import { documentsRoutes } from './modules/documents/documents.routes.js'
import { issuesRoutes } from './modules/issues/issues.routes.js'
import { notificationsRoutes } from './modules/notifications/notifications.routes.js'
import { portfolioContentRoutes, publicPortfolioRoutes } from './modules/portfolio/portfolio.routes.js'
import { projectsRoutes } from './modules/projects/projects.routes.js'
import { rolesRoutes } from './modules/roles/roles.routes.js'
import { tasksRoutes } from './modules/tasks/tasks.routes.js'
import { usersRoutes } from './modules/users/users.routes.js'

export const api = Router()

// Public
api.get('/health', (_req, res) => res.json({ data: { status: 'ok' } }))
api.use('/auth', authRoutes)
api.use('/public/portfolio', publicPortfolioRoutes)

// Everything below requires a signed-in user; each route then checks its own permission.
const secured = Router()
secured.use(authenticate)
secured.use('/me', meRoutes)
secured.use(requirePasswordCurrent)
secured.use('/audit-logs', auditRoutes)
secured.use('/modules', accessRoutes)
secured.use('/roles', rolesRoutes)
secured.use('/users', usersRoutes)
secured.use('/projects', projectsRoutes)
secured.use('/approvals', approvalsRoutes)
secured.use('/notifications', notificationsRoutes)
secured.use('/activity', activityRoutes)
secured.use('/dashboard', dashboardRoutes)
secured.use('/portfolio-content', portfolioContentRoutes)
secured.use(tasksRoutes) // /projects/:projectId/tasks, /tasks/:id
secured.use(issuesRoutes) // /projects/:projectId/issues, /issues/:id
secured.use(documentsRoutes) // /projects/:projectId/documents, /documents/:id
api.use(secured)
