/**
 * Modules and their actions. The seed writes these into `modules` and `permissions`
 * (permission key = "<module>.<action>"). Adding a module or action here and re-running
 * the seed is all it takes; existing rows are kept.
 *
 * Module keys match the Admin app's config/modules.js. "roles", "approvals", "activity" and "audit"
 * have no sidebar entry of their own; they only carry permissions.
 */
export const CATALOGUE = [
  { key: 'dashboard', name: 'Dashboard', actions: ['view'] },
  { key: 'projects', name: 'Projects', actions: ['view', 'view_all', 'create', 'edit', 'archive', 'delete', 'manage_members', 'approve'] },
  { key: 'drawings', name: 'Drawings & Documents', actions: ['view', 'upload', 'review', 'approve', 'delete', 'manage_access'] },
  { key: 'dsr', name: 'Daily Site Reports (DSR)', actions: ['view', 'create', 'edit', 'approve'] },
  { key: 'manpower', name: 'Manpower', actions: ['view', 'edit'] },
  { key: 'tasks', name: 'Tasks & Work', actions: ['view', 'create', 'edit', 'approve', 'delete'] },
  { key: 'issues', name: 'Issues & Coordination', actions: ['view', 'create', 'edit', 'close'] },
  { key: 'materials', name: 'Materials', actions: ['view', 'request', 'approve'] },
  { key: 'procurement', name: 'Procurement', actions: ['view', 'create', 'process', 'approve'] },
  { key: 'vendors', name: 'Vendors', actions: ['view', 'create', 'edit'] },
  { key: 'imprest', name: 'Imprest', actions: ['view', 'create', 'approve'] },
  { key: 'schedule', name: 'Work Schedule', actions: ['view', 'edit'] },
  { key: 'reports', name: 'Reports & Analytics', actions: ['view', 'export'] },
  { key: 'users', name: 'Users & Access', actions: ['view', 'create', 'edit', 'approve', 'suspend', 'deactivate'] },
  { key: 'roles', name: 'Roles & Permissions', actions: ['view', 'create', 'edit', 'delete'] },
  { key: 'approvals', name: 'Approvals', actions: ['view', 'decide'] },
  { key: 'activity', name: 'Activity Log', actions: ['view'] },
  { key: 'audit', name: 'Audit Log', actions: ['view'] },
  { key: 'website', name: 'Website Management', actions: ['view', 'edit'] },
  { key: 'settings', name: 'Settings', actions: ['view', 'edit'] },
]
