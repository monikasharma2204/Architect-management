import { env } from '../../config/env'
import { getFileTicket } from '../../services/drawings.service'

/**
 * View opens the file in a new tab; Download saves it. The tab is opened straight away (before the
 * Server answers) so pop-up blockers allow it.
 */
export async function viewRevision(revisionId) {
  const tab = window.open('about:blank', '_blank')
  try {
    const { path } = await getFileTicket(revisionId, 'inline')
    if (tab) tab.location.href = `${env.apiBaseUrl}${path}`
    else window.location.assign(`${env.apiBaseUrl}${path}`)
  } catch (error) {
    tab?.close()
    throw error
  }
}

export async function downloadRevision(revisionId) {
  const { path } = await getFileTicket(revisionId, 'attachment')
  window.location.assign(`${env.apiBaseUrl}${path}`)
}
