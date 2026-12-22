/**
 * Built-in roles. The seed creates them once; after that their permissions are edited in the
 * Admin app (Users & Access → Roles), and the seed never overwrites those edits.
 *
 * - Principal Admin always holds every permission (the seed re-syncs it) and cannot be edited.
 * - Admin starts with every permission. Only a Principal Admin can change it or assign it.
 * - Admin starts without drawings.approve (client rule, 17 Dec 2026: only Architects and the Principal Admin
 *   approve drawings). A Principal Admin can give it back in Roles.
 * - Architect, Client, Consultant, Site Team and Contractor are project roles: they apply on the projects
 *   a user is added to. Drawings permissions follow the client-confirmed matrix (17 Dec 2026); other
 *   modules are still starting templates.
 * - `defaultDisciplineAccess`: what a new project member with this role gets ("selected" means only the
 *   disciplines chosen for them).
 * - Global roles never receive PROJECT_ONLY_PERMISSIONS (see catalogue.js).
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
    description: 'Company-wide administration. Starts with full access except approving drawings; a Principal Admin can change it.',
    scope: 'global',
    permissions: 'all',
    exclude: ['drawings.approve'],
  },
  {
    key: 'architect',
    name: 'Architect',
    description: 'Project role. Uploads go live as GFC; approves other people\'s drawings.',
    scope: 'project',
    permissions: [
      'dashboard.view',
      'projects.view',
      'drawings.view',
      'drawings.upload',
      'drawings.upload_gfc',
      'drawings.view_unreleased',
      'drawings.approve',
      'drawings.transmit',
      'drawings.documents_view',
      'drawings.documents_upload',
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
    description: 'Project role. Uploads go to review; sees drawings under review.',
    scope: 'project',
    permissions: [
      'dashboard.view',
      'projects.view',
      'drawings.view',
      'drawings.upload',
      'drawings.view_unreleased',
      'drawings.documents_view',
      'drawings.documents_upload',
      'dsr.view',
      'schedule.view',
      'issues.view',
      'approvals.view',
    ],
  },
  {
    key: 'consultant',
    name: 'Consultant',
    description: 'Project role: structural, MEP, IT and other consultants. Sees only their own unapproved drawings.',
    scope: 'project',
    defaultDisciplineAccess: 'selected',
    permissions: [
      'dashboard.view',
      'projects.view',
      'drawings.view',
      'drawings.upload',
      'drawings.documents_view',
      'drawings.documents_upload',
      'issues.view',
      'issues.create',
    ],
  },
  {
    key: 'site_team',
    name: 'Site Team',
    description: 'Project role (starting template). Sees only current GFC drawings.',
    scope: 'project',
    defaultDisciplineAccess: 'selected',
    permissions: [
      'dashboard.view',
      'projects.view',
      'drawings.view',
      'drawings.documents_view',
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
    description: 'Project role (starting template). Sees only current GFC drawings.',
    scope: 'project',
    defaultDisciplineAccess: 'selected',
    permissions: ['dashboard.view', 'projects.view', 'drawings.view', 'tasks.view', 'tasks.edit', 'issues.view', 'issues.create'],
  },
]
