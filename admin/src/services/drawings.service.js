import { apiRequest } from './apiClient'

// Drawings & Documents. Always uses the Server (no mock data): permissions decide what is listed.
export const getDrawingSettings = () => apiRequest('/drawing-settings')
export const getDrawingAccess = (projectId) => apiRequest(`/projects/${projectId}/drawings/access`)
export const listDrawings = (projectId, query) => apiRequest(`/projects/${projectId}/drawings`, { query, withMeta: true })

// Disciplines (company-wide list)
export const createDiscipline = (body) => apiRequest('/disciplines', { method: 'POST', body })
export const updateDiscipline = (id, body) => apiRequest(`/disciplines/${id}`, { method: 'PATCH', body })

// Folders
export const listFolders = (projectId) => apiRequest(`/projects/${projectId}/drawing-folders`)
export const createFolder = (projectId, name) => apiRequest(`/projects/${projectId}/drawing-folders`, { method: 'POST', body: { name } })
export const renameFolder = (id, name) => apiRequest(`/drawing-folders/${id}`, { method: 'PATCH', body: { name } })
export const deleteFolder = (id) => apiRequest(`/drawing-folders/${id}`, { method: 'DELETE' })
export const moveToFolder = (documentId, folderId) => apiRequest(`/drawings/${documentId}/folder`, { method: 'PUT', body: { folderId } })

// Resumable uploads
export const startUpload = (projectId, body) => apiRequest(`/projects/${projectId}/uploads`, { method: 'POST', body })
export const listMyUploads = (projectId) => apiRequest(`/projects/${projectId}/uploads`)
export const getUpload = (uploadId) => apiRequest(`/uploads/${uploadId}`)
export const completeUpload = (uploadId) => apiRequest(`/uploads/${uploadId}/complete`, { method: 'POST' })
export const cancelUpload = (uploadId) => apiRequest(`/uploads/${uploadId}`, { method: 'DELETE' })

/** Sends bytes [start, start + blob.size) of a file of `total` bytes. */
export const sendChunk = (uploadId, blob, start, total, signal) =>
  apiRequest(`/uploads/${uploadId}`, {
    method: 'PUT',
    body: new Blob([blob], { type: 'application/octet-stream' }),
    headers: { 'Content-Range': `bytes ${start}-${start + blob.size - 1}/${total}` },
    signal,
  })

// Review
export const getReviewQueue = (projectId) => apiRequest(`/projects/${projectId}/drawings/review`)
export const getMySubmissions = (projectId) => apiRequest(`/projects/${projectId}/drawings/mine`)
export const getRevisionComments = (revisionId) => apiRequest(`/revisions/${revisionId}/comments`)
export const approveRevision = (revisionId, comment) => apiRequest(`/revisions/${revisionId}/approve`, { method: 'POST', body: { comment } })
export const rejectRevision = (revisionId, comment) => apiRequest(`/revisions/${revisionId}/reject`, { method: 'POST', body: { comment } })
export const withdrawRevision = (revisionId) => apiRequest(`/revisions/${revisionId}/withdraw`, { method: 'POST' })

// Files: a one-minute, single-use address (never a Drive link)
export const getFileTicket = (revisionId, disposition) => apiRequest(`/revisions/${revisionId}/file-ticket`, { method: 'POST', body: { disposition } })
export const getDrawing = (documentId) => apiRequest(`/drawings/${documentId}`)

// Overview, other documents, archive and Trash
export const getDrawingStats = (projectId) => apiRequest(`/projects/${projectId}/drawings/stats`)
export const listDocuments = (projectId, query) => apiRequest(`/projects/${projectId}/documents`, { query, withMeta: true })
export const listArchive = (projectId, query) => apiRequest(`/projects/${projectId}/drawings/archive`, { query, withMeta: true })
export const archiveDocument = (documentId, body) => apiRequest(`/drawings/${documentId}/archive`, { method: 'POST', body })
export const restoreDocument = (documentId) => apiRequest(`/drawings/${documentId}/restore`, { method: 'POST' })
export const trashDocument = (documentId, body) => apiRequest(`/drawings/${documentId}/trash`, { method: 'POST', body })
export const recoverDocument = (documentId) => apiRequest(`/drawings/${documentId}/recover`, { method: 'POST' })

// Transmittals
export const listTransmittals = (projectId, query) => apiRequest(`/projects/${projectId}/transmittals`, { query, withMeta: true })
export const createTransmittal = (projectId, body) => apiRequest(`/projects/${projectId}/transmittals`, { method: 'POST', body })
export const issueTransmittal = (id) => apiRequest(`/transmittals/${id}/issue`, { method: 'POST' })
export const cancelTransmittal = (id, reason) => apiRequest(`/transmittals/${id}/cancel`, { method: 'POST', body: { reason } })
export const acknowledgeTransmittal = (id) => apiRequest(`/transmittals/${id}/acknowledge`, { method: 'POST' })
