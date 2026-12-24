/**
 * Addresses of the other Aditya Constructions apps, read from the environment so the
 * same code works locally and on the live subdomains:
 *   .env.development  used by `npm run dev`   (local addresses)
 *   .env.production   or the hosting provider's settings, used by `npm run build`
 * See .env.example.
 */
const withoutTrailingSlash = (url) => (url ? url.trim().replace(/\/+$/, '') : '')

export const ADMIN_APP_URL = withoutTrailingSlash(import.meta.env.VITE_ADMIN_APP_URL)

/** Sign-in page of a role (admin, architect, client, site-team, contractor), or '' when the address is not configured. */
export const roleLoginUrl = (roleId) => (ADMIN_APP_URL ? `${ADMIN_APP_URL}/login/${roleId}` : '')

export const ADMIN_LOGIN_URL = roleLoginUrl('admin')
