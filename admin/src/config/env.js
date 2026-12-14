/**
 * Runtime settings, read from the environment so the same code runs locally and on the
 * live subdomains:
 *   .env.development  used by `npm run dev`   (local addresses, already set up)
 *   .env.production   or the hosting provider's settings, used by `npm run build`
 * See .env.example.
 */
const withoutTrailingSlash = (url) => (url ? url.trim().replace(/\/+$/, '') : '')

export const env = {
  // Mock data only in local development, and only when VITE_USE_MOCKS=true. Never in a build.
  useMocks: import.meta.env.DEV && import.meta.env.VITE_USE_MOCKS === 'true',
  // The Server API, e.g. http://localhost:4000/api/v1 or https://api.example.com/api/v1
  apiBaseUrl: withoutTrailingSlash(import.meta.env.VITE_API_BASE_URL),
  // The public website, for the "Back to website" link on the sign-in page (optional).
  websiteUrl: withoutTrailingSlash(import.meta.env.VITE_WEBSITE_URL),
}
