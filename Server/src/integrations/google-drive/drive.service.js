import { env } from '../../config/env.js'
import { HttpError } from '../../lib/httpError.js'

/**
 * Google Drive integration (placeholder).
 *
 * Plan:
 * - A Google service account owns a root folder (GOOGLE_DRIVE_ROOT_FOLDER_ID).
 * - Each project gets its own folder (projects.driveFolderId) with sub-folders per category
 *   (Drawings, BOQs, Photos, Reports…).
 * - Files are uploaded browser → Server → Drive, so Drive credentials never reach the browser.
 * - Only metadata is stored in the database: driveFileId, driveWebLink, mimeType, sizeBytes, checksum.
 * - Downloads go through the Server after a permission check.
 *
 * To implement: `npm install googleapis`, create the client in driveClient.js from
 * GOOGLE_SERVICE_ACCOUNT_FILE, and fill in the functions below. Their names and return shapes
 * are what the rest of the Server already expects.
 */

export const isDriveConfigured = () => Boolean(env.GOOGLE_SERVICE_ACCOUNT_FILE && env.GOOGLE_DRIVE_ROOT_FOLDER_ID)

const notConfigured = () =>
  new HttpError(501, 'DRIVE_NOT_CONFIGURED', 'File storage is not set up yet. Ask an administrator to connect Google Drive.')

/** Returns the Drive folder id for a project (and category), creating folders when missing. */
// eslint-disable-next-line no-unused-vars
export async function ensureProjectFolder(project, category) {
  throw notConfigured()
}

/**
 * Uploads a file stream and returns { driveFileId, driveWebLink, mimeType, sizeBytes, checksum }.
 */
// eslint-disable-next-line no-unused-vars
export async function uploadFile({ folderId, fileName, mimeType, stream }) {
  throw notConfigured()
}

/** Returns a short-lived link to view or download the file. */
// eslint-disable-next-line no-unused-vars
export async function getFileLink(driveFileId) {
  throw notConfigured()
}
