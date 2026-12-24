/**
 * Drawings access rules, in one place. Pure functions with no database access, so every rule is
 * unit-tested (tests/drawings.policy.test.js). Routes and services build a context with
 * `drawingContext()` (drawings.access.js) and ask these functions; nothing else decides access.
 *
 * Context: {
 *   userId,
 *   permissions: Set of permission keys the user holds on the project (roles + overrides),
 *   allDisciplines: true when the user may see every discipline,
 *   disciplineIds: Set of discipline ids allowed when allDisciplines is false,
 * }
 * Document: { id, kind, status, disciplineId, createdById, currentGfcRevisionId, latestIssuedRevisionId }
 * Revision: { id, status, uploadedById, driveFileId }
 */

export const P = {
  view: 'drawings.view',
  upload: 'drawings.upload',
  uploadGfc: 'drawings.upload_gfc',
  viewUnreleased: 'drawings.view_unreleased',
  approve: 'drawings.approve',
  viewHistory: 'drawings.view_history',
  archive: 'drawings.archive',
  delete: 'drawings.delete',
  manageAccess: 'drawings.manage_access',
  transmit: 'drawings.transmit',
  documentsView: 'drawings.documents_view',
  documentsUpload: 'drawings.documents_upload',
  settings: 'drawings.settings',
}

const PENDING_STATES = ['under_review', 'rejected', 'withdrawn']

const has = (ctx, key) => ctx.permissions.has(key)
const viewKey = (document) => (document.kind === 'document' ? P.documentsView : P.view)
const uploadKey = (kind) => (kind === 'document' ? P.documentsUpload : P.upload)

/** Discipline check. Records without a discipline (other documents) pass. */
export function inDiscipline(ctx, disciplineId) {
  if (!disciplineId) return true
  return ctx.allDisciplines || ctx.disciplineIds.has(disciplineId)
}

/** Sees unreleased work (Under Review, Rejected, non-GFC issues) of everyone on the project. */
export const seesUnreleased = (ctx) => has(ctx, P.viewUnreleased)

/** Can open the document's page at all (the register row and its details). */
export function canSeeDocument(ctx, document, { uploadedByMe = false } = {}) {
  if (document.status === 'deleted') return has(ctx, P.delete) || has(ctx, P.archive)
  if (document.status === 'archived') return has(ctx, P.archive)
  if (!has(ctx, viewKey(document)) || !inDiscipline(ctx, document.disciplineId)) return false
  if (document.kind === 'document') return true
  if (document.currentGfcRevisionId) return true
  return seesUnreleased(ctx) || uploadedByMe
}

/**
 * Whether a revision's label, date and state are listed for this user (not its file).
 * Site roles see the GFC history; uploaders also see their own submissions.
 */
export function canListRevision(ctx, document, revision) {
  if (has(ctx, P.viewHistory) || seesUnreleased(ctx)) return true
  if (revision.uploadedById && revision.uploadedById === ctx.userId) return true
  if (document.kind === 'document') return true
  return revision.status === 'gfc' || revision.status === 'superseded'
}

/** Whether the user may preview or download this revision's file. */
export function canOpenFile(ctx, document, revision) {
  if (!revision.driveFileId || document.status === 'deleted') return false
  if (document.status === 'archived') return has(ctx, P.archive)
  if (!has(ctx, viewKey(document)) || !inDiscipline(ctx, document.disciplineId)) return false
  if (has(ctx, P.viewHistory)) return true

  const mine = revision.uploadedById === ctx.userId
  if (document.kind === 'document') return revision.id === document.latestIssuedRevisionId || mine

  if (revision.id === document.currentGfcRevisionId) return true
  if (revision.status === 'issued' && revision.id === document.latestIssuedRevisionId) return seesUnreleased(ctx)
  if (PENDING_STATES.includes(revision.status)) return seesUnreleased(ctx) || mine
  return false // superseded and older revisions: history holders only
}

/** Can upload a new drawing (or document) in this discipline. */
export function canUpload(ctx, kind, disciplineId) {
  return has(ctx, uploadKey(kind)) && inDiscipline(ctx, disciplineId)
}

/**
 * The state an upload starts in.
 * - Holders of drawings.upload_gfc (Architects) choose any status marked selectable; GFC by default.
 * - Everyone else always starts at Under Review, whatever they asked for.
 * Returns { status: 'gfc' | 'issued' | 'under_review', issueStatusKey }.
 * `statuses` is the list of active issue statuses ({ key, isGfc, selectableByArchitect }).
 */
export function initialRevisionState(ctx, kind, requestedKey, statuses) {
  if (kind === 'document') return { status: 'issued', issueStatusKey: null }
  if (!has(ctx, P.uploadGfc)) return { status: 'under_review', issueStatusKey: 'under_review' }
  const key = requestedKey ?? statuses.find((s) => s.isGfc)?.key
  const chosen = statuses.find((s) => s.key === key && s.selectableByArchitect)
  if (!chosen) return null // not a permitted status
  if (chosen.isGfc) return { status: 'gfc', issueStatusKey: chosen.key }
  if (chosen.key === 'under_review') return { status: 'under_review', issueStatusKey: chosen.key }
  return { status: 'issued', issueStatusKey: chosen.key }
}

/**
 * Can approve or reject this revision. Only holders of drawings.approve (Architect, Admin, Principal Admin)
 * in the drawing's discipline. Uploaders may decide their own submission only when they hold
 * drawings.upload_gfc (an Architect who sent their own drawing for review).
 */
export function canDecide(ctx, document, revision) {
  if (document.kind !== 'drawing' || document.status !== 'active') return false
  if (revision.status !== 'under_review') return false
  if (!has(ctx, P.approve) || !inDiscipline(ctx, document.disciplineId)) return false
  if (revision.uploadedById === ctx.userId && !has(ctx, P.uploadGfc)) return false
  return true
}

/** The uploader may withdraw their own revision while it is Under Review. */
export const canWithdraw = (ctx, document, revision) =>
  document.status === 'active' && revision.status === 'under_review' && revision.uploadedById === ctx.userId

/** Buttons for the document page, so the UI never offers what the Server would refuse. */
export function documentActions(ctx, document) {
  const active = document.status === 'active'
  const mine = Boolean(document.createdById) && document.createdById === ctx.userId
  return {
    uploadRevision: active && canUpload(ctx, document.kind, document.disciplineId),
    // Sorting into folders: people who run the register, and whoever added the record.
    moveToFolder: active && (has(ctx, P.settings) || has(ctx, P.approve) || (mine && has(ctx, uploadKey(document.kind)))),
    archive: active && has(ctx, P.archive),
    restore: document.status === 'archived' && has(ctx, P.archive),
    delete: document.status === 'archived' && has(ctx, P.delete), // Move to Trash
    recover: document.status === 'deleted' && has(ctx, P.delete),
    manageAccess: active && has(ctx, P.manageAccess),
    viewHistory: has(ctx, P.viewHistory),
    transmit: active && document.kind === 'drawing' && has(ctx, P.transmit),
  }
}
