import { ADMIN_LOGIN_URL } from '../utils/appUrls.js'

export const mainNavigation = [
  { label: 'Home', to: '/' },
  { label: 'About Us', to: '/about' },
  { label: 'Our Work', to: '/work' },
  { label: 'Our Team', to: '/team' },
  { label: 'Contact', to: '/contact' },
]

// Roles shown as cards on the Project Login page. Each card opens
// /project-login/<id>, a login page titled for that role, with its own side photo.
// Admin is the exception: its card opens the Admin app's sign-in page (href).
export const projectLoginRoles = [
  { id: 'admin', label: 'Admin', description: 'Manage sites, teams and project access.', href: ADMIN_LOGIN_URL, imageProject: 'vijay-lodha-house', imageIndex: 2 },
  { id: 'architect', label: 'Architect', description: 'Share drawings and design updates.', imageProject: 'the-meraaki-kitchen', imageIndex: 1 },
  { id: 'client', label: 'Client', description: 'Follow the progress of your project.', imageProject: 'rajat-agarwal-house', imageIndex: 1 },
  { id: 'site-team', label: 'Site Team', description: 'Daily site work and updates.', imageProject: 'alok-agarwal-house', imageIndex: 0 },
  { id: 'contractor', label: 'Contractor', description: 'Your assigned work and drawings.', imageProject: 'pc-totuka-and-sons', imageIndex: 0 },
]

export const findProjectLoginRole = (id) => projectLoginRoles.find((role) => role.id === id)
