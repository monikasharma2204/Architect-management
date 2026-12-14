/**
 * Built-in roles. The seed creates them once; after that their permissions are edited in the
 * Admin app (Users & Access → Roles), and the seed never overwrites those edits.
 *
 * - Principal Admin always holds every permission (the seed re-syncs it) and cannot be edited.
 * - Admin starts with every permission. Only a Principal Admin can change it or assign it.
 * - Architect, Client, Site Team and Contractor are project roles: they apply on the projects
 *   a user is added to. Their permissions below are STARTING TEMPLATES ONLY, pending the
 *   client's confirmation of the final access rules.
 */
export const PRINCIPAL_ADMIN = 'principal_admin'
export const ADMIN = 'admin'

/** Roles only a Principal Admin may assign, remove, or edit. */
export const PROTECTED_ROLE_KEYS = [PRINCIPAL_ADMIN, ADMIN]

export const SYSTEM_ROLES = [
  {
    key: PRINCIPAL_ADMIN,
    name: 'Principal Admin',
    description: 'Owner account. Full access, manages Admins. Permissions cannot be changed.',
    scope: 'global',
    permissions: 'all',
  },
  {
    key: ADMIN,
    name: 'Admin',
    description: 'Company-wide administration. Starts with full access; a Principal Admin can narrow it.',
    scope: 'global',
    permissions: 'all',
  },
  {
    key: 'architect',
    name: 'Architect',
    description: 'Project role (starting template).',
    scope: 'project',
    permissions: [
      'dashboard.view',
      'projects.view',
      'drawings.view',
      'drawings.upload',
      'drawings.review',
      'tasks.view',
      'tasks.create',
      'tasks.edit',
      'issues.view',
      'issues.create',
      'issues.edit',
      'schedule.view',
      'approvals.view',
    ],
  },
  {
    key: 'client',
    name: 'Client',
    description: 'Project role (starting template).',
    scope: 'project',
    permissions: ['dashboard.view', 'projects.view', 'drawings.view', 'dsr.view', 'schedule.view', 'issues.view', 'approvals.view'],
  },
  {
    key: 'site_team',
    name: 'Site Team',
    description: 'Project role (starting template).',
    scope: 'project',
    permissions: [
      'dashboard.view',
      'projects.view',
      'drawings.view',
      'dsr.view',
      'dsr.create',
      'manpower.view',
      'manpower.edit',
      'tasks.view',
      'tasks.edit',
      'issues.view',
      'issues.create',
      'materials.view',
      'materials.request',
      'imprest.view',
      'imprest.create',
    ],
  },
  {
    key: 'contractor',
    name: 'Contractor',
    description: 'Project role (starting template).',
    scope: 'project',
    permissions: ['dashboard.view', 'projects.view', 'drawings.view', 'tasks.view', 'tasks.edit', 'issues.view', 'issues.create'],
  },
]
