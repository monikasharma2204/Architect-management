/**
 * Module registry. The sidebar, the routes and the module pages are all built from this list.
 *
 * - `key` matches the `modules.key` column on the Server.
 * - `permission` is the permission key a user needs to see the module. Nothing here is tied to a role:
 *   the Server decides which permissions each user has, and the UI only reads that list.
 * - `ready`: the screen exists. The Admin portal also lists modules still being built; the other portals
 *   show only finished ones, to keep them simple.
 * - `selfService`: shown to people who mark their own attendance, not tied to a permission.
 * - The Server can also switch a module off (see `enabledModules` in the session); it then disappears here.
 */
export const MODULES = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    description: 'Overview of projects, approvals and updates',
    icon: 'home',
    path: '/',
    ready: true,
    permission: 'dashboard.view',
  },
  {
    key: 'my-attendance',
    module: 'manpower',
    label: 'My Attendance',
    description: 'Check in, check out and your history',
    icon: 'calendar-clock',
    path: '/my-attendance',
    ready: true,
    selfService: true,
  },
  {
    key: 'projects',
    label: 'Projects',
    description: 'Create, manage and monitor projects',
    icon: 'projects',
    path: '/projects',
    ready: true,
    permission: 'projects.view',
  },
  {
    key: 'drawings',
    label: 'Drawings & Documents',
    description: 'Upload, version control and share drawings, BOQs and documents',
    icon: 'document',
    path: '/drawings',
    ready: true,
    permission: 'drawings.view',
  },
  {
    key: 'dsr',
    label: 'Daily Site Reports (DSR)',
    description: 'Site updates, progress and photos',
    icon: 'clipboard',
    path: '/daily-site-reports',
    permission: 'dsr.view',
  },
  {
    key: 'manpower',
    label: 'Manpower & Attendance',
    description: 'Employee attendance and corrections',
    icon: 'users',
    path: '/manpower',
    ready: true,
    permission: 'manpower.attendance_view',
  },
  {
    key: 'tasks',
    label: 'Tasks & Work',
    description: 'Assign, track and close work items',
    icon: 'check-square',
    path: '/tasks',
    permission: 'tasks.view',
  },
  {
    key: 'issues',
    label: 'Issues & Coordination',
    description: 'Log, track and resolve site issues',
    icon: 'alert',
    path: '/issues',
    permission: 'issues.view',
  },
  {
    key: 'materials',
    label: 'Materials',
    description: 'Material requests, issue and usage',
    icon: 'cubes',
    path: '/materials',
    permission: 'materials.view',
  },
  {
    key: 'procurement',
    label: 'Procurement',
    description: 'RFQs, quotations and purchase orders',
    icon: 'cart',
    path: '/procurement',
    permission: 'procurement.view',
  },
  {
    key: 'vendors',
    label: 'Vendors',
    description: 'Vendor directory and performance',
    icon: 'handshake',
    path: '/vendors',
    permission: 'vendors.view',
  },
  {
    key: 'imprest',
    label: 'Imprest',
    description: 'Site petty cash and expense tracking',
    icon: 'wallet',
    path: '/imprest',
    permission: 'imprest.view',
  },
  {
    key: 'schedule',
    label: 'Work Schedule',
    description: 'Project plan, milestones and lookahead',
    icon: 'calendar',
    path: '/work-schedule',
    permission: 'schedule.view',
  },
  {
    key: 'reports',
    label: 'Reports & Analytics',
    description: 'Progress, productivity and insights',
    icon: 'chart',
    path: '/reports',
    permission: 'reports.view',
  },
  {
    key: 'users',
    label: 'Users & Access',
    description: 'Manage users, roles and permissions',
    icon: 'user-shield',
    path: '/users',
    ready: true,
    permission: 'users.view',
  },
  {
    key: 'website',
    label: 'Website Management',
    description: 'Portfolio pages, projects and enquiries',
    icon: 'globe',
    path: '/website',
    permission: 'website.view',
  },
  {
    key: 'settings',
    label: 'Settings',
    description: 'Company profile and system preferences',
    icon: 'settings',
    path: '/settings',
    permission: 'settings.view',
  },
]

export const getModule = (key) => MODULES.find((module) => module.key === key)
