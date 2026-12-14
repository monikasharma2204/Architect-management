/**
 * Shape of GET /me. The Server builds this from the user's roles, project memberships
 * and permission overrides. Nothing in the UI assumes a particular role.
 */
export const mockSession = {
  user: {
    id: 'u-ravi',
    name: 'Ravi Jain',
    email: 'ravi@adityaconstructions.in',
    avatarUrl: null,
    roleLabel: 'Administrator',
  },
  // Global permission keys. Remove one here to see its module, widget or button disappear.
  permissions: [
    'dashboard.view',
    'projects.view', 'projects.create', 'projects.edit',
    'drawings.view', 'drawings.review',
    'dsr.view',
    'manpower.view',
    'tasks.view', 'tasks.approve',
    'issues.view', 'issues.close',
    'materials.view',
    'procurement.view', 'procurement.process',
    'vendors.view',
    'imprest.view',
    'schedule.view',
    'reports.view',
    'users.view',
    'website.view',
    'settings.view',
    'approvals.view', 'approvals.decide',
    'activity.view',
  ],
  // Extra permissions granted on specific projects only (project id -> keys).
  projectPermissions: {},
  // Global permissions removed on specific projects (project id -> keys).
  projectDenied: {},
  // Modules switched on for this installation. Omit to allow all.
  enabledModules: null,
}
