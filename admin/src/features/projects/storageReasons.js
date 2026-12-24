/** What went wrong after Google sent the person back, in plain words. */
const REASONS = {
  CANCELLED: 'Google sign-in was cancelled. Nothing was changed.',
  INVALID_STATE: 'That sign-in link has expired or was already used. Please click Connect Google Drive again.',
  GOOGLE_ERROR: 'Google did not complete the sign-in. Please try again.',
  SCOPE_MISSING: 'Google Drive access was not allowed. Please connect again and tick the box that lets the app see the files it creates.',
  ACCOUNT_MISMATCH: 'That is a different Google account. To reconnect, choose the same account as before. To use a new account, click Add Another Google Drive.',
  FOLDERS_FAILED: 'Google Drive is connected, but the project folders could not be created. Use Check connection on the project page to try again.',
  FORBIDDEN: 'You are not allowed to connect Google Drive for this project. The Principal Admin can give you access.',
  TOO_MANY: 'This project already has the most Google accounts it can hold (10).',
  PROJECT_CLOSED: 'This project is archived or deleted, so Google Drive cannot be connected.',
}
/** What to say after a sign-in that worked. */
const SUCCESS = {
  ALREADY_CONNECTED: 'That Google account is already connected to this project, so nothing was added. Its sign-in was renewed.',
  ADDED: 'Google Drive added. New files still go to the Primary until you change it.',
}
export const storageSuccess = (reason) => SUCCESS[reason] ?? 'Google Drive connected. The project folders are ready.'
export const storageReason = (reason) => REASONS[reason] ?? REASONS.GOOGLE_ERROR
