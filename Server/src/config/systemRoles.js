/**
 * Built-in roles. The seed creates them once; after that their permissions are edited in the
 * Admin app (Users & Access → Roles), and the seed never overwrites those edits.
 *
 * - Principal Admin always holds every permission (the seed re-syncs it) and cannot be edited.
 * - Admin starts with every permission, including approving drawings (client rule, 24 Dec 2026).
 *   Only a Principal Admin can change it or assign it.
 * - Architect, Client, Consultant, Site Team and Contractor are project roles: they apply on the projects
 *   a user is added to. Drawings permissions follow the client-confirmed matrix (17 Dec 2026); other
 *   modules are still starting templates.
 * - `defaultDisciplineAccess`: what a new project member with this role gets ("selected" means only the
 *   disciplines chosen for them).
 * - `portal`: the login portal the role opens. Consultants use the Architect portal (there are only five).
 * - Global roles never receive PROJECT_ONLY_PERMISSIONS (see catalogue.js).
 */
export const PRINCIPAL_ADMIN = 'principal_admin'
export const ADMIN = 'admin'

/** Roles only a Principal Admin may assign, remove, or edit. */
export const PROTECTED_ROLE_KEYS = [PRINCIPAL_ADMIN, ADMIN]

export const SYSTEM_ROLES = [
  {
    key: PRINCIPAL_ADMIN,
    portal: 'admin',
    name: 'Principal Admin',
    description: 'Owner account. Full access, manages Admins. Permissions cannot be changed.',
    scope: 'global',
    permissions: 'all',
  },
  {
    key: ADMIN,
    portal: 'admin',
    name: 'Admin',
    description: 'Company-wide administration. Starts with full access; a Principal Admin can change it.',
    scope: 'global',
    permissions: 'all',
    exclude: ['projects.manage_storage'], // a Principal Admin can give this (client rule, 24 Dec 2026)
  },
  {
    key: 'architect',
    portal: 'architect',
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
    portal: 'client',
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
    portal: 'architect',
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
    portal: 'site_team',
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
      'manpower.attendance_self',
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
    portal: 'contractor',
    name: 'Contractor',
    description: 'Project role, read-only. Sees only current GFC drawings.',
    scope: 'project',
    defaultDisciplineAccess: 'selected',
    permissions: ['dashboard.view', 'projects.view', 'drawings.view', 'tasks.view', 'issues.view'], // read-only (client rule, 24 Dec 2026)
  },
]
