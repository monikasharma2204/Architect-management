/** The five login portals, in order of preference when an account belongs to more than one. */
export const PORTALS = { admin: 'Admin', architect: 'Architect', client: 'Client', site_team: 'Site Team', contractor: 'Contractor' }
export const PORTAL_KEYS = Object.keys(PORTALS)
export const portalLabel = (key) => PORTALS[key] ?? key
