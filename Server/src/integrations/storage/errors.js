/** The stored Google sign-in no longer works (revoked, password changed, expired). The project must be reconnected. */
export class StorageAuthError extends Error {
  constructor(message = 'The Google account needs to be connected again.') {
    super(message)
    this.code = 'STORAGE_RECONNECT_NEEDED'
  }
}

/** Google Drive could not be reached or refused the request for another reason. */
export class StorageUnavailableError extends Error {
  constructor(message = 'Google Drive could not be reached. Please try again in a few minutes.') {
    super(message)
    this.code = 'STORAGE_UNAVAILABLE'
  }
}

/** The project's Google account has no space left. */
export class StorageQuotaError extends Error {
  constructor(message = 'This project’s Google Drive is full. Ask the Principal Admin to free up space or add storage to that Google account.') {
    super(message)
    this.code = 'STORAGE_FULL'
  }
}

/** Drive forgot an upload session (expired after about a week, or cancelled). The upload must start again. */
export class StorageSessionExpiredError extends Error {
  constructor(message = 'This upload has expired. Please start it again.') {
    super(message)
    this.code = 'UPLOAD_EXPIRED'
  }
}
