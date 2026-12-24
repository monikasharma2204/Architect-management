/** Display settings for users, roles and projects. The Server owns the rules; this only labels them. */

export const USER_STATUS = {
  pending: { label: 'Waiting approval', tone: 'warning' },
  invited: { label: 'Invited', tone: 'info' },
  active: { label: 'Active', tone: 'success' },
  suspended: { label: 'Suspended', tone: 'danger' },
  deactivated: { label: 'Deactivated', tone: 'neutral' },
}

/** Filter chips on the Users page, in order. */
export const USER_STATUS_FILTERS = ['pending', 'active', 'suspended', 'deactivated']

export const PROJECT_STATUS = {
  planned: { label: 'Planned', tone: 'info' },
  active: { label: 'Active', tone: 'success' },
  on_hold: { label: 'On hold', tone: 'warning' },
  completed: { label: 'Completed', tone: 'bronze' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
}

// Same list as Server/src/config/projects.js.
export const PROJECT_TYPES = ['Commercial', 'Residential', 'Industrial', 'Retail', 'Hospitality', 'Institutional', 'Interior']

/** Timeline filter on the Projects page (Server: PROJECT_TIMELINES). */
export const PROJECT_TIMELINES = [
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'upcoming', label: 'Starting later' },
  { value: 'ending_soon', label: 'Ending in 30 days' },
  { value: 'overdue', label: 'Past end date' },
  { value: 'completed', label: 'Completed' },
]

export const PROJECT_SORTS = [
  { value: 'updated', label: 'Last Updated' },
  { value: 'newest', label: 'Newest' },
  { value: 'name', label: 'Name (A–Z)' },
  { value: 'start', label: 'Start Date' },
  { value: 'end', label: 'Completion Date' },
  { value: 'progress', label: 'Progress' },
]

export const ROLE_SCOPE = {
  global: { label: 'Company-wide', hint: 'Applies everywhere the user works.' },
  project: { label: 'Project role', hint: 'Applies only on the projects the user is added to.' },
}

/** Friendly names for permission actions in the role editor. */
export const ACTION_LABELS = {
  view: 'View',
  view_all: 'View all projects',
  create: 'Create',
  edit: 'Edit',
  delete: 'Delete',
  archive: 'Archive / restore',
  manage_members: 'Manage members',
  manage_storage: 'Manage Google Drive storage (given by a Principal Admin)',
  approve: 'Approve',
  upload: 'Upload',
  review: 'Review',
  manage_access: 'Manage document access',
  request: 'Request',
  process: 'Process',
  close: 'Close',
  export: 'Export',
  decide: 'Decide',
  suspend: 'Suspend / reactivate',
  deactivate: 'Deactivate',
  attendance_self: 'Mark own attendance (project roles)',
  attendance_view: "See employees' attendance",
  attendance_manage: 'Approve attendance corrections',
}

export const actionLabel = (action) => ACTION_LABELS[action] ?? action.replace(/_/g, ' ')

/** Audit log action -> readable label (falls back to the action key). */
export const AUDIT_ACTIONS = {
  login_succeeded: 'Signed in',
  login_failed: 'Failed sign-in',
  login_locked: 'Sign-in locked',
  login_wrong_portal: 'Tried another login',
  attendance_checked_in: 'Checked in',
  attendance_checked_out: 'Checked out',
  attendance_correction_requested: 'Attendance correction requested',
  attendance_correction_approved: 'Attendance correction approved',
  attendance_correction_rejected: 'Attendance correction rejected',
  attendance_policy_changed: 'Working hours changed',
  logout: 'Signed out',
  password_changed: 'Password changed',
  user_created: 'User created',
  user_updated: 'User updated',
  user_roles_changed: 'User roles changed',
  user_approved: 'User approved',
  user_suspended: 'User suspended',
  user_reactivated: 'User reactivated',
  user_deactivated: 'User deactivated',
  user_password_reset: 'Password reset',
  principal_admin_created: 'Principal Admin created',
  principal_admin_password_reset: 'Principal Admin password reset',
  role_created: 'Role created',
  role_updated: 'Role updated',
  role_deleted: 'Role deleted',
  role_permissions_changed: 'Role permissions changed',
  project_created: 'Project created',
  project_updated: 'Project updated',
  project_archived: 'Project archived',
  project_restored: 'Project restored',
  member_added: 'Member added',
  member_updated: 'Member updated',
  member_removed: 'Member removed',
  member_permissions_changed: 'Member permissions changed',
  document_access_changed: 'Document access changed',
  'storage.connected': 'Google Drive connected',
  'storage.reconnected': 'Google Drive reconnected',
  'storage.disconnected': 'Google Drive disconnected',
  'storage.checked': 'Google Drive checked',
  'storage.primary_changed': 'Primary Google Drive changed',
  'storage.uploads_changed': 'Google Drive uploads turned on or off',
}

/** A random temporary password that meets the Server's rules (10+ chars, letters and numbers). */
export function generateTempPassword() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
  const digits = '23456789'
  const pick = (set, n) => Array.from(crypto.getRandomValues(new Uint32Array(n)), (x) => set[x % set.length]).join('')
  return `${pick(letters, 4)}-${pick(digits, 4)}-${pick(letters, 4)}`
}
