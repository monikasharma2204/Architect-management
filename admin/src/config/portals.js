import admin from '../assets/login/admin.jpg'
import architect from '../assets/login/architect.jpg'
import client from '../assets/login/client.jpg'
import contractor from '../assets/login/contractor.jpg'
import siteTeam from '../assets/login/site-team.jpg'

/**
 * The five sign-in portals. The Server decides which of them an account belongs to (from its roles)
 * and what it may do; this only names them. `slug` is the address: /login/<slug>.
 */
export const PORTALS = [
  { key: 'admin', slug: 'admin', image: admin },
  { key: 'architect', slug: 'architect', image: architect },
  { key: 'client', slug: 'client', image: client },
  { key: 'site_team', slug: 'site-team', image: siteTeam },
  { key: 'contractor', slug: 'contractor', image: contractor },
]

/** English names, for the Admin screens (roles) and the browser tab. */
export const PORTAL_LABELS = { admin: 'Admin', architect: 'Architect', client: 'Client', site_team: 'Site Team', contractor: 'Contractor' }

export const getPortal = (key) => PORTALS.find((p) => p.key === key) ?? PORTALS[0]

/** The portal of a /login address, or null when the address is not a login page. `/login` alone is Admin. */
export function portalFromPath(pathname) {
  const [first, slug, ...rest] = pathname.split('/').filter(Boolean)
  if (first !== 'login' || rest.length) return null
  if (!slug) return PORTALS[0]
  return PORTALS.find((p) => p.slug === slug) ?? null
}
