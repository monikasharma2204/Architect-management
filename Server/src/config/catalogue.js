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
  { key: 'projects', name: 'Projects', actions: ['view', 'view_all', 'create', 'edit', 'archive', 'delete', 'manage_members', 'approve', 'manage_storage'] },
  {
    key: 'drawings',
    name: 'Drawings & Documents',
    actions: [
      'view', // register and current GFC drawings in permitted disciplines
      'upload', // upload drawings and new revisions
      'upload_gfc', // own uploads go live as GFC (project roles only, never Principal Admin / Admin)
      'view_unreleased', // every Under Review, Rejected and non-GFC drawing on the project
      'approve', // approve (becomes GFC) or reject
      'view_history', // open and download superseded / older revisions
      'archive', // archive and restore
      'delete', // permanently delete archived documents (files go to the project's Drive Trash)
      'manage_access', // restrict single documents to named people or roles
      'transmit', // create drawing transmittals
      'documents_view', // other project documents (BOQ, contracts, reports)
      'documents_upload',
      'settings', // disciplines, consultant designations, issue statuses, upload limit
    ],
  },
  { key: 'dsr', name: 'Daily Site Reports (DSR)', actions: ['view', 'create', 'edit', 'approve'] },
  {
    key: 'manpower',
    name: 'Manpower & Attendance',
    actions: [
      'view',
      'edit',
      'attendance_self', // mark own attendance (project roles only; can also be set per person)
      'attendance_view', // see employees' attendance
      'attendance_manage', // approve or reject correction requests
      'settings', // working hours, cutoff, weekly holidays
    ],
  },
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

/**
 * Permissions that can only be given through a project role or a project-level override, never to a
 * global role. "Uploads go live as GFC" belongs to the Architect's role on a project; Principal Admin and
 * Admin uploads always go to review. Marking own attendance is for people working on a project; an office
 * administrator who should also mark it gets the setting on their account.
 */
export const PROJECT_ONLY_PERMISSIONS = ['drawings.upload_gfc', 'manpower.attendance_self']

/** Permissions only a Principal Admin may give, or give a role that holds them. */
export const PRINCIPAL_GRANTED_PERMISSIONS = ['projects.manage_storage']

/** Permissions removed once from older installs (replaced by newer keys). */
export const RETIRED_PERMISSIONS = { 'drawings.review': 'drawings.view_unreleased' }
