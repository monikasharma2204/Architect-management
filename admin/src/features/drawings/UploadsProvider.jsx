import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { cancelUpload, completeUpload, getUpload, sendChunk, startUpload } from '../../services/drawings.service'
import { UploadsContext } from './uploadsContext'

/**
 * Runs drawing uploads in the background so they keep going while people move around the app.
 * Files go up in 8 MB parts. A dropped connection is retried automatically (with growing pauses),
 * resuming from the byte the Server already has; after several failures the upload waits for
 * "Try again", and it also resumes by itself when the connection comes back.
 */
const RETRY_DELAYS = [2000, 4000, 8000, 15000, 30000]
// Errors that trying again will not fix.
const FINAL_CODES = new Set([
  'FILE_TYPE_MISMATCH',
  'FILE_TYPE_NOT_ALLOWED',
  'FILE_TOO_LARGE',
  'UPLOAD_EXPIRED',
  'UPLOAD_CLOSED',
  'DOC_NUMBER_TAKEN',
  'REVIEW_PENDING',
  'FORBIDDEN',
  'BAD_REQUEST',
  'VALIDATION_ERROR',
  'NOT_FOUND',
  'STORAGE_NOT_CONNECTED',
  'STORAGE_RECONNECT_NEEDED',
])

const wait = (ms, signal) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(new DOMException('Cancelled', 'AbortError'))
    })
  })

let counter = 0

export default function UploadsProvider({ children }) {
  const [uploads, setUploads] = useState([])
  const [version, setVersion] = useState(0) // goes up when an upload finishes, so lists reload
  const files = useRef(new Map()) // id → { file, request, projectId, controller }

  const update = useCallback((id, patch) => setUploads((list) => list.map((u) => (u.id === id ? { ...u, ...patch } : u))), [])

  const finish = useCallback(
    (id, result) => {
      update(id, { status: 'done', sent: files.current.get(id)?.file.size, result, error: null })
      files.current.delete(id)
      setVersion((v) => v + 1)
    },
    [update],
  )

  const run = useCallback(
    async (id) => {
      const entry = files.current.get(id)
      if (!entry) return
      const controller = new AbortController()
      entry.controller = controller
      const { signal } = controller
      const { file, request, projectId } = entry

      try {
        if (!entry.uploadId) {
          update(id, { status: 'starting', error: null })
          const started = await startUpload(projectId, request)
          entry.uploadId = started.uploadId
          entry.chunkSize = started.chunkSize
          entry.willBe = started.willBe
          update(id, { uploadId: started.uploadId, willBe: started.willBe })
        } else {
          // Resuming: ask the Server where to continue from.
          const state = await getUpload(entry.uploadId)
          update(id, { sent: state.receivedBytes })
          if (state.status === 'completed') return finish(id, { ...state, revisionStatus: entry.willBe })
          if (!['open', 'uploaded'].includes(state.status)) throw Object.assign(new Error(state.error ?? 'This upload can no longer continue. Please start it again.'), { code: 'UPLOAD_CLOSED' })
          entry.sent = state.receivedBytes
        }

        update(id, { status: 'uploading', error: null })
        let sent = entry.sent ?? 0
        let failures = 0
        while (sent < file.size) {
          const end = Math.min(sent + entry.chunkSize, file.size)
          try {
            const result = await sendChunk(entry.uploadId, file.slice(sent, end), sent, file.size, signal)
            sent = result.receivedBytes
            failures = 0
          } catch (error) {
            if (error.name === 'AbortError') throw error
            if (error.code === 'OFFSET_MISMATCH') {
              sent = error.details?.receivedBytes ?? sent
            } else if (FINAL_CODES.has(error.code) || failures >= RETRY_DELAYS.length) {
              throw error
            } else {
              update(id, { status: 'retrying', error: 'Connection lost. Trying again…' })
              await wait(RETRY_DELAYS[failures++], signal)
              update(id, { status: 'uploading', error: null })
            }
          }
          entry.sent = sent
          update(id, { sent })
        }

        update(id, { status: 'finishing' })
        const done = await completeUpload(entry.uploadId)
        finish(id, done)
      } catch (error) {
        if (error.name === 'AbortError') return
        const final = FINAL_CODES.has(error.code)
        update(id, { status: final ? 'failed' : 'paused', error: error.message })
      }
    },
    [update, finish],
  )

  const enqueue = useCallback(
    (projectId, request, file, label) => {
      const id = `u${++counter}`
      files.current.set(id, { file, request, projectId })
      setUploads((list) => [{ id, projectId, fileName: file.name, label, total: file.size, sent: 0, status: 'starting', error: null }, ...list])
      run(id)
      return id
    },
    [run],
  )

  const retry = useCallback((id) => run(id), [run])

  const cancel = useCallback(
    async (id) => {
      const entry = files.current.get(id)
      entry?.controller?.abort()
      update(id, { status: 'cancelled', error: null })
      files.current.delete(id)
      if (entry?.uploadId) await cancelUpload(entry.uploadId).catch(() => {})
    },
    [update],
  )

  const dismiss = useCallback((id) => setUploads((list) => list.filter((u) => u.id !== id)), [])

  // Pick paused uploads up again when the connection comes back.
  useEffect(() => {
    const onOnline = () => uploads.filter((u) => u.status === 'paused').forEach((u) => run(u.id))
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [uploads, run])

  // Warn before closing the tab while files are still going up.
  const active = uploads.some((u) => ['starting', 'uploading', 'retrying', 'finishing'].includes(u.status))
  useEffect(() => {
    if (!active) return undefined
    const onBeforeUnload = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [active])

  const value = useMemo(() => ({ uploads, version, enqueue, retry, cancel, dismiss }), [uploads, version, enqueue, retry, cancel, dismiss])
  return <UploadsContext.Provider value={value}>{children}</UploadsContext.Provider>
}
