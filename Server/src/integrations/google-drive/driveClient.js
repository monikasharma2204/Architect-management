/**
 * Creates the authenticated Google Drive client once Drive is set up, e.g.:
 *
 *   import { google } from 'googleapis'
 *   const auth = new google.auth.GoogleAuth({
 *     keyFile: env.GOOGLE_SERVICE_ACCOUNT_FILE,
 *     scopes: ['https://www.googleapis.com/auth/drive'],
 *   })
 *   export const drive = google.drive({ version: 'v3', auth })
 *
 * Left empty on purpose so the Server runs without Google credentials.
 */
export const drive = null
