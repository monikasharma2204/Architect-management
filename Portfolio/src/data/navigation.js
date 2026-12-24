import { roleLoginUrl } from '../utils/appUrls.js'

export const mainNavigation = [
  { label: 'Home', to: '/' },
  { label: 'About Us', to: '/about' },
  { label: 'Our Work', to: '/work' },
  { label: 'Our Team', to: '/team' },
  { label: 'Contact', to: '/contact' },
]

// Roles shown as cards on the Project Login page. Each card opens that role's sign-in page in the
// management app (href). /project-login/<id> on this website forwards there, for old links.
export const projectLoginRoles = [
  { id: 'admin', label: 'Admin', description: 'Manage sites, teams and project access.' },
  { id: 'architect', label: 'Architect', description: 'Share drawings and design updates.' },
  { id: 'client', label: 'Client', description: 'Follow the progress of your project.' },
  { id: 'site-team', label: 'Site Team', description: 'Daily site work and updates.' },
  { id: 'contractor', label: 'Contractor', description: 'Your assigned work and drawings.' },
].map((role) => ({ ...role, href: roleLoginUrl(role.id) }))

export const findProjectLoginRole = (id) => projectLoginRoles.find((role) => role.id === id)
