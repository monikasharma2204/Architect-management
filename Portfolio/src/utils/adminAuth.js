/**
 * Admin sign-in from the website. The Server checks the password and sets a secure,
 * httpOnly session cookie; the browser is then sent to the Admin app, which picks the
 * session up from that cookie. No password or token is stored by the website.
 *
 * Settings (Portfolio/.env, see .env.example):
 *   VITE_API_BASE_URL   the Server API, e.g. http://localhost:4000/api/v1
 *   VITE_ADMIN_APP_URL  the Admin app, e.g. http://localhost:5174
 */
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api/v1'
export const ADMIN_APP_URL = import.meta.env.VITE_ADMIN_APP_URL ?? 'http://localhost:5174'

export async function signInToAdmin({ identifier, password }) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ identifier: identifier.trim(), password }),
    })
  } catch {
    throw new Error('Could not reach the server. Please check your connection and try again.')
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => null)
    throw new Error(payload?.error?.message ?? 'Sign-in failed. Please try again.')
  }
}
