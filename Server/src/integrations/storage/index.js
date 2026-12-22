import { env } from '../../config/env.js'
import { fakeStorage } from './fakeStorage.js'
import { googleDrive } from './googleDrive.js'

export { StorageAuthError, StorageQuotaError, StorageSessionExpiredError, StorageUnavailableError } from './errors.js'

/**
 * The file store used by the Drawings module. Google Drive normally; an in-memory fake when
 * STORAGE_DRIVER=fake (tests). Callers only use this interface, never Google directly.
 */
export const storage = env.STORAGE_DRIVER === 'fake' ? fakeStorage : googleDrive
