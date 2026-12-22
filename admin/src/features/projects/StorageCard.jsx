import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { TextField } from '../../components/form/Field'
import Alert from '../../components/ui/Alert'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Modal from '../../components/ui/Modal'
import ProgressBar from '../../components/ui/ProgressBar'
import SectionHeader from '../../components/ui/SectionHeader'
import { SkeletonRows } from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/toastContext'
import { useAsync } from '../../hooks/useAsync'
import { checkStorage, disconnectStorage, getStorageStatus, startStorageConnect } from '../../services/storage.service'
import { formatDate } from '../../utils/date'
import { storageSize } from '../../utils/fileSize'

const STATUS = {
  connected: { label: 'Connected', tone: 'success', icon: 'check-circle' },
  needs_reconnect: { label: 'Needs reconnecting', tone: 'warning', icon: 'alert' },
  disconnected: { label: 'Disconnected', tone: 'neutral', icon: 'pause' },
  not_connected: { label: 'Not connected', tone: 'neutral', icon: 'cloud' },
}

// What went wrong after Google sent the Principal Admin back, in plain words.
const REASONS = {
  CANCELLED: 'Google sign-in was cancelled. Nothing was changed.',
  INVALID_STATE: 'That sign-in link has expired or was already used. Please click Connect Google Drive again.',
  GOOGLE_ERROR: 'Google did not complete the sign-in. Please try again.',
  SCOPE_MISSING: 'Google Drive access was not allowed. Please connect again and tick the box that lets the app see the files it creates.',
  ACCOUNT_MISMATCH: 'Files for this project are already stored in another Google account. Please sign in with that same account.',
  FOLDERS_FAILED: 'Google Drive is connected, but the project folders could not be created. Use Check connection to try again.',
  FORBIDDEN: 'Only the Principal Admin can connect Google Drive.',
  PROJECT_CLOSED: 'This project is archived or deleted, so Google Drive cannot be connected.',
}

/**
 * Where this project's drawings and documents are stored (one Google account per project).
 * The Principal Admin connects, checks and disconnects; other people only see whether it is ready.
 * Hidden for people with no drawing access on the project.
 */
export default function StorageCard({ project }) {
  const state = useAsync(() => getStorageStatus(project.id).catch((error) => (error.status === 403 ? null : Promise.reject(error))), project.id)
  const { notify } = useToast()
  const [params, setParams] = useSearchParams()
  const [busy, setBusy] = useState(null)
  // Outcome of the Google sign-in (the Server redirects back here with ?storage=…).
  const outcome = params.get('storage')
  const reason = params.get('reason')
  const [error, setError] = useState(() => (outcome === 'error' ? (REASONS[reason] ?? REASONS.GOOGLE_ERROR) : null))
  const [disconnecting, setDisconnecting] = useState(false)

  // Show the outcome once (also under React's double-run in development), then tidy the address bar.
  const shown = useRef(false)
  useEffect(() => {
    if (!outcome || shown.current) return
    shown.current = true
    if (outcome === 'connected') notify('Google Drive connected. The project folders are ready.')
    const next = new URLSearchParams(params)
    next.delete('storage')
    next.delete('reason')
    setParams(next, { replace: true })
  }, [outcome, notify, params, setParams])

  if (state.data === null) return null
  if (!state.data) {
    return (
      <Card className="p-4 sm:p-5">
        <SectionHeader icon="cloud" title="File storage" />
        <div className="mt-4">{state.error ? <Alert>{state.error.message}</Alert> : <SkeletonRows rows={2} />}</div>
      </Card>
    )
  }

  const s = state.data
  const status = STATUS[s.status] ?? STATUS.not_connected
  const writable = !project.isArchived

  const connect = async () => {
    setBusy('connect')
    setError(null)
    try {
      const { authUrl } = await startStorageConnect(project.id)
      window.location.assign(authUrl)
    } catch (err) {
      setError(err.message)
      setBusy(null)
    }
  }

  const check = async () => {
    setBusy('check')
    setError(null)
    try {
      const fresh = await checkStorage(project.id)
      if (fresh.status === 'connected' && !fresh.lastError) notify('Google Drive is working and the folders are in place.')
      state.reload()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card className="p-4 sm:p-5">
      <SectionHeader icon="cloud" title="File storage" subtitle="Where this project’s drawings and documents are kept." />

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Badge tone={status.tone}>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true">{s.status === 'connected' ? '✓' : s.status === 'needs_reconnect' ? '!' : '–'}</span>
            Google Drive: {status.label}
          </span>
        </Badge>
        {s.accountEmail && <span className="min-w-0 break-all text-sm text-charcoal">{s.accountEmail}</span>}
      </div>

      {s.canManage && s.connectedAt && (
        <p className="mt-2 text-xs text-muted">
          Connected {formatDate(s.connectedAt)}
          {s.connectedBy && ` by ${s.connectedBy.name}`}
          {s.lastCheckedAt && ` · last checked ${formatDate(s.lastCheckedAt)}`}
        </p>
      )}

      {s.canManage && s.connected && s.quota && <QuotaMeter quota={s.quota} />}

      <div className="mt-3 space-y-3">
        {!s.canManage && s.connected && ['critical', 'full'].includes(s.storageLevel) && (
          <Alert tone="warning">
            {s.storageLevel === 'full' ? 'This project’s Google Drive is full, so uploads will fail.' : 'This project’s Google Drive is almost full.'} Please tell
            the Principal Admin.
          </Alert>
        )}
        {!s.configured && s.canManage && (
          <Alert tone="info">Google Drive has not been set up on the Server yet. Follow the Google Drive setup guide, then come back here.</Alert>
        )}
        {s.status === 'needs_reconnect' && (
          <Alert tone="warning">
            Google no longer accepts the saved sign-in, so uploads and downloads are paused.
            {s.canManage ? ' Click Reconnect and sign in with the same Google account.' : ' The Principal Admin needs to reconnect it.'}
          </Alert>
        )}
        {!s.canManage && !s.connected && s.status !== 'needs_reconnect' && (
          <p className="text-sm text-muted">Drawings can be uploaded once the Principal Admin connects this project’s Google Drive.</p>
        )}
        {s.canManage && s.lastError && s.status === 'connected' && <Alert tone="warning">{s.lastError}</Alert>}
        <Alert>{error}</Alert>
      </div>

      {s.canManage && writable && (
        <div className="mt-4 flex flex-wrap gap-3">
          {s.status !== 'connected' && (
            <Button icon="cloud" onClick={connect} disabled={!s.configured || Boolean(busy)}>
              {busy === 'connect' ? 'Opening Google…' : s.status === 'not_connected' ? 'Connect Google Drive' : 'Reconnect'}
            </Button>
          )}
          {s.status !== 'not_connected' && s.status !== 'disconnected' && (
            <Button variant="outline" icon="refresh" onClick={check} disabled={Boolean(busy)}>
              {busy === 'check' ? 'Checking…' : 'Check connection'}
            </Button>
          )}
          {s.status !== 'not_connected' && s.status !== 'disconnected' && (
            <Button variant="ghost" icon="pause" onClick={() => setDisconnecting(true)} disabled={Boolean(busy)}>
              Disconnect
            </Button>
          )}
        </div>
      )}

      <DisconnectDialog
        project={disconnecting ? project : null}
        onClose={() => setDisconnecting(false)}
        onDone={() => {
          setDisconnecting(false)
          notify('Google Drive disconnected. The files stay in that Google account.')
          state.reload()
        }}
      />
    </Card>
  )
}

const QUOTA_TONE = { ok: 'success', warning: 'warning', critical: 'danger', full: 'danger' }
const QUOTA_NOTE = {
  warning: 'Storage is filling up. Plan to free up space or add storage to this Google account soon.',
  critical: 'Storage is almost full. Uploads will stop when it is full: free up space or add storage to this Google account now.',
  full: 'Storage is full, so uploads are refused. Free up space (empty the Drive Trash) or add storage to this Google account.',
}

/** Used and free space of the project's Google account (Principal Admin only). */
function QuotaMeter({ quota }) {
  const limited = quota.limitBytes != null
  return (
    <div className="mt-4 rounded-xl border border-line bg-ivory/60 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="font-medium text-chocolate">Storage used</span>
        <span className="tabular-nums text-charcoal">
          {limited ? `${storageSize(quota.usageBytes)} of ${storageSize(quota.limitBytes)} (${quota.usedPct}%)` : `${storageSize(quota.usageBytes)} · no limit reported`}
        </span>
      </div>
      {limited && (
        <>
          <ProgressBar value={quota.usedPct} tone={QUOTA_TONE[quota.level]} label="Google Drive storage used" className="mt-2 h-2.5" />
          <p className="mt-2 text-xs text-muted">
            {storageSize(quota.availableBytes)} free · counts the whole Google account, including Gmail, Photos and the Drive Trash · measured{' '}
            {formatDate(quota.checkedAt)}
          </p>
        </>
      )}
      {QUOTA_NOTE[quota.level] && (
        <Alert tone="warning" className="mt-3">
          {QUOTA_NOTE[quota.level]}
        </Alert>
      )}
    </div>
  )
}

function DisconnectDialog({ project, onClose, onDone }) {
  return (
    <Modal open={Boolean(project)} title="Disconnect Google Drive?" size="sm" onClose={onClose}>
      {project && <DisconnectForm key={project.id} project={project} onClose={onClose} onDone={onDone} />}
    </Modal>
  )
}

function DisconnectForm({ project, onClose, onDone }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const matches = code.trim().toUpperCase() === project.code.toUpperCase()

  const submit = async (event) => {
    event.preventDefault()
    if (!matches) return
    setBusy(true)
    setError(null)
    try {
      await disconnectStorage(project.id, code.trim())
      onDone()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="text-sm text-charcoal">
        Nobody will be able to upload, view or download this project’s files until it is connected again. The files themselves stay
        safely in the Google account. To reconnect later, sign in with the same Google account.
      </p>
      <TextField label={`Type ${project.code} to confirm`} value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" disabled={busy} />
      <Alert>{error}</Alert>
      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" variant="danger" icon="pause" disabled={!matches || busy}>
          {busy ? 'Disconnecting…' : 'Disconnect'}
        </Button>
      </div>
    </form>
  )
}
