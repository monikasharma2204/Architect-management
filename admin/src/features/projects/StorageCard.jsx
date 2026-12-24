import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { TextField } from '../../components/form/Field'
import Icon from '../../components/icons/Icon'
import ActionMenu from '../../components/ui/ActionMenu'
import Alert from '../../components/ui/Alert'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import Modal from '../../components/ui/Modal'
import ProgressBar from '../../components/ui/ProgressBar'
import SectionHeader from '../../components/ui/SectionHeader'
import { SkeletonRows } from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/toastContext'
import { useAsync } from '../../hooks/useAsync'
import { checkStorage, disconnectStorage, getStorageStatus, setPrimaryStorage, setStorageUploads, startStorageConnect } from '../../services/storage.service'
import { cn } from '../../utils/cn'
import { formatDate, pluralize, relativeTime } from '../../utils/date'
import { storageSize } from '../../utils/fileSize'
import { storageReason, storageSuccess } from './storageReasons'

const STATUS = {
  connected: { label: 'Connected', tone: 'success' },
  needs_reconnect: { label: 'Needs reconnecting', tone: 'warning' },
  disconnected: { label: 'Disconnected', tone: 'neutral' },
  not_connected: { label: 'Not connected', tone: 'neutral' },
}

const files = (n) => `${n} ${pluralize(n, 'file')}`

/**
 * The Google Drive accounts that hold this project's files. New uploads go to the Primary; every file
 * is opened from the account it was uploaded to. The Principal Admin (and people they allow) manage
 * them; other people only see whether storage is ready. Hidden without drawing access on the project.
 */
export default function StorageCard({ project }) {
  const state = useAsync(() => getStorageStatus(project.id).catch((error) => (error.status === 403 ? null : Promise.reject(error))), project.id)
  const { notify } = useToast()
  const [params, setParams] = useSearchParams()
  const [busy, setBusy] = useState(null) // 'add' or a connection id
  // Outcome of the Google sign-in (the Server redirects back here with ?storage=…).
  const outcome = params.get('storage')
  const reason = params.get('reason')
  const [error, setError] = useState(() => (outcome === 'error' ? storageReason(reason) : null))
  const [primary, setPrimary] = useState(null)
  const [disconnecting, setDisconnecting] = useState(null)

  // Show the outcome once (also under React's double-run in development), then tidy the address bar.
  const shown = useRef(false)
  useEffect(() => {
    if (!outcome || shown.current) return
    shown.current = true
    if (outcome === 'connected') notify(storageSuccess(reason))
    const next = new URLSearchParams(params)
    next.delete('storage')
    next.delete('reason')
    setParams(next, { replace: true })
  }, [outcome, reason, notify, params, setParams])

  if (state.data === null) return null
  if (!state.data) {
    return (
      <Card className="p-4 sm:p-5">
        <SectionHeader icon="cloud" title="File Storage" />
        <div className="mt-4">{state.error ? <Alert>{state.error.message}</Alert> : <SkeletonRows rows={2} />}</div>
      </Card>
    )
  }

  const s = state.data
  if (!s.canManage) return <MemberView s={s} />

  const writable = !project.isArchived
  const connections = s.connections
  const main = connections.find((c) => c.isPrimary)
  const others = connections.filter((c) => !c.isPrimary && c.status === 'connected')

  /** Runs one change, showing its error here and reloading the figures. */
  const run = async (key, action, done) => {
    setBusy(key)
    setError(null)
    try {
      const fresh = await action()
      if (done) notify(done(fresh))
      state.reload()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(null)
    }
  }

  const connect = async (connectionId) => {
    setBusy(connectionId ?? 'add')
    setError(null)
    try {
      const { authUrl } = await startStorageConnect(project.id, { connectionId })
      window.location.assign(authUrl)
    } catch (err) {
      setError(err.message)
      setBusy(null)
    }
  }

  const check = (c) =>
    run(
      c.id,
      () => checkStorage(project.id, c.id),
      (fresh) => {
        const now = fresh.connections.find((x) => x.id === c.id)
        return now.status === 'connected' && !now.lastError ? `${c.accountEmail} is working.` : `${c.accountEmail} needs attention.`
      },
    )

  const toggleUploads = (c) =>
    run(
      c.id,
      () => setStorageUploads(project.id, c.id, !c.acceptsUploads),
      () => (c.acceptsUploads ? 'New uploads turned off. Its files still open as before.' : 'New uploads turned on.'),
    )

  return (
    <Card className="p-4 sm:p-5">
      <SectionHeader icon="cloud" title="File Storage" subtitle="Google Drive accounts that keep this project’s files." />

      <div className="mt-4 space-y-3">
        {!s.configured && <Alert tone="info">Google Drive has not been set up on the Server yet. Follow the Google Drive setup guide, then come back here.</Alert>}
        <Alert>{error}</Alert>
        {main && <PrimaryWarning main={main} others={others} />}
        {s.unverifiedFiles > 0 && (
          <Alert tone="warning">
            {files(s.unverifiedFiles)} from before several accounts were possible {s.unverifiedFiles === 1 ? 'is' : 'are'} not matched to an account yet. Use Check
            Connection on each account to match {s.unverifiedFiles === 1 ? 'it' : 'them'}.
          </Alert>
        )}
        {connections.length ? (
          <ul className="space-y-3">
            {connections.map((c) => (
              <li key={c.id}>
                <Connection
                  c={c}
                  busy={busy === c.id}
                  locked={Boolean(busy) || !s.configured}
                  writable={writable}
                  onReconnect={() => connect(c.id)}
                  onCheck={() => check(c)}
                  onPrimary={() => setPrimary(c)}
                  onToggleUploads={() => toggleUploads(c)}
                  onDisconnect={() => setDisconnecting(c)}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-line-strong px-4 py-5 text-center text-sm text-muted">
            No Google Drive is connected yet, so files cannot be uploaded to this project.
          </p>
        )}
      </div>

      {writable && (
        <Button variant={connections.length ? 'outline' : 'primary'} icon={connections.length ? 'plus' : 'cloud'} onClick={() => connect()} disabled={!s.configured || Boolean(busy)} className="mt-4 w-full">
          {busy === 'add' ? 'Opening Google…' : connections.length ? 'Add Another Google Drive' : 'Connect Google Drive'}
        </Button>
      )}
      {connections.length > 0 && (
        <p className="mt-3 text-xs leading-relaxed text-muted">
          Storage figures are for the whole Google account, so they may include Gmail, Google Photos and other files. New files go to the Primary; older files
          stay where they were uploaded.
        </p>
      )}

      <ConfirmDialog
        open={Boolean(primary)}
        title="Change the Primary Google Drive?"
        message={
          primary &&
          `New files will be saved in ${primary.accountEmail}. Files already uploaded are not moved and will keep opening from their own account${main ? `, so keep ${main.accountEmail} connected` : ''}.`
        }
        confirmLabel="Set as Primary"
        onClose={() => setPrimary(null)}
        onConfirm={async () => {
          await setPrimaryStorage(project.id, primary.id)
          notify(`New files now go to ${primary.accountEmail}.`)
          state.reload()
        }}
      />
      <Modal open={Boolean(disconnecting)} title="Disconnect Google Drive?" size="sm" onClose={() => setDisconnecting(null)}>
        {disconnecting && (
          <DisconnectForm
            key={disconnecting.id}
            project={project}
            c={disconnecting}
            hasOthers={connections.some((x) => x.id !== disconnecting.id && x.status !== 'disconnected')}
            onClose={() => setDisconnecting(null)}
            onDone={() => {
              setDisconnecting(null)
              notify('Google Drive disconnected. Nothing was deleted in that account.')
              state.reload()
            }}
          />
        )}
      </Modal>
    </Card>
  )
}

/** What people who do not manage storage see: ready or not, and whether space is running out. */
function MemberView({ s }) {
  const status = STATUS[s.status] ?? STATUS.not_connected
  return (
    <Card className="p-4 sm:p-5">
      <SectionHeader icon="cloud" title="File Storage" subtitle="Where this project’s files are kept." />
      <div className="mt-4 space-y-3">
        <Badge tone={status.tone}>Google Drive: {status.label}</Badge>
        {s.connected && ['critical', 'full'].includes(s.storageLevel) && (
          <Alert tone="warning">
            {s.storageLevel === 'full' ? 'This project’s Google Drive is full, so uploads will fail.' : 'This project’s Google Drive is almost full.'} Please tell the
            Principal Admin.
          </Alert>
        )}
        {s.status === 'needs_reconnect' && <Alert tone="warning">Uploads are paused until the Principal Admin reconnects this project’s Google Drive.</Alert>}
        {!s.connected && s.status !== 'needs_reconnect' && <p className="text-sm text-muted">Files can be uploaded once the Principal Admin connects this project’s Google Drive.</p>}
      </div>
    </Card>
  )
}

/** Says what to do when new uploads cannot go to the Primary. */
function PrimaryWarning({ main, others }) {
  const full = main.quota?.level === 'full'
  if (!full && main.status !== 'needs_reconnect') return null
  return (
    <Alert tone="warning">
      <span className="font-medium">{full ? 'The Primary Google Drive is full.' : 'The Primary Google Drive needs reconnecting.'}</span> New uploads to it will fail.{' '}
      {others.length ? 'Set another account as Primary, or add a new one.' : 'Add another Google Drive and set it as Primary.'}
    </Alert>
  )
}

const QUOTA_TONE = { ok: 'success', warning: 'warning', critical: 'danger', full: 'danger' }

function Connection({ c, busy, locked, writable, onReconnect, onCheck, onPrimary, onToggleUploads, onDisconnect }) {
  const status = STATUS[c.status]
  const live = c.status === 'connected'
  const actions = [
    writable && live && !c.isPrimary && { label: 'Set as Primary', icon: 'flag', onClick: onPrimary },
    c.status !== 'disconnected' && { label: 'Check Connection', icon: 'refresh', onClick: onCheck },
    writable && live && { label: 'Reconnect', icon: 'cloud', onClick: onReconnect },
    writable && !c.isPrimary && live && { label: c.acceptsUploads ? 'Turn off new uploads' : 'Turn on new uploads', icon: c.acceptsUploads ? 'pause' : 'upload', onClick: onToggleUploads },
    c.status !== 'disconnected' && { label: 'Disconnect', icon: 'close', tone: 'danger', onClick: onDisconnect },
  ]
  return (
    <div className={cn('rounded-xl border p-3.5 transition-colors', c.isPrimary ? 'border-bronze/50 bg-cream/35' : 'border-line bg-ivory/50')}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="break-all text-sm font-medium text-chocolate">{c.accountEmail}</p>
          <p className="mt-1.5 flex flex-wrap gap-1.5">
            {c.isPrimary && (
              <Badge tone="bronze" className="gap-1 border border-bronze/30">
                <Icon name="flag" size={12} />
                Primary
              </Badge>
            )}
            <Badge tone={status.tone}>{status.label}</Badge>
            {live && !c.acceptsUploads && <Badge>Old files only</Badge>}
          </p>
        </div>
        {!locked && <ActionMenu label={`Actions for ${c.accountEmail}`} items={actions} triggerClassName="-mr-1.5 -mt-1.5" />}
        {busy && <span className="text-xs text-muted">Please wait…</span>}
      </div>

      {live && <Quota quota={c.quota} />}
      {c.status === 'needs_reconnect' && (
        <div className="mt-3 space-y-3">
          <p className="text-sm text-charcoal">Google no longer accepts the saved sign-in, so files in this account cannot be opened. Sign in with this same account again.</p>
          {writable && (
            <Button size="sm" icon="cloud" onClick={onReconnect} disabled={locked} className="min-h-11">
              Reconnect
            </Button>
          )}
        </div>
      )}
      {c.status === 'disconnected' && writable && (
        <Button size="sm" variant="outline" icon="cloud" onClick={onReconnect} disabled={locked} className="mt-3 min-h-11">
          Connect again
        </Button>
      )}
      {c.lastError && live && <p className="mt-2 text-xs text-warning">{c.lastError}</p>}

      <p className="mt-2.5 text-xs text-muted">
        {files(c.fileCount)} in this project
        {c.lastCheckedAt && ` · Checked ${relativeTime(c.lastCheckedAt)}`}
        {c.connectedAt && ` · Connected ${formatDate(c.connectedAt)}${c.connectedBy ? ` by ${c.connectedBy.name}` : ''}`}
      </p>
    </div>
  )
}

/** Used, free and total space of the Google account. */
function Quota({ quota }) {
  if (!quota) return <p className="mt-3 text-sm text-muted">Storage details are not available right now.</p>
  if (quota.limitBytes == null) {
    return <p className="mt-3 text-sm text-charcoal">{storageSize(quota.usageBytes)} used · Google does not report a limit for this account</p>
  }
  return (
    <div className="mt-3">
      <ProgressBar value={quota.usedPct} tone={QUOTA_TONE[quota.level]} label="Google account storage used" />
      <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
        {[
          ['Used', quota.usageBytes],
          ['Available', quota.availableBytes],
          ['Total', quota.limitBytes],
        ].map(([label, bytes]) => (
          <div key={label}>
            <dt className="text-muted">{label}</dt>
            <dd className="text-sm font-medium tabular-nums text-chocolate">{storageSize(bytes)}</dd>
          </div>
        ))}
      </dl>
      {quota.level === 'critical' && <p className="mt-2 text-xs text-danger">Almost full. Add another Google Drive or free up space soon.</p>}
      {quota.level === 'full' && <p className="mt-2 text-xs text-danger">Full. New files cannot be saved here; existing files still open.</p>}
    </div>
  )
}

function DisconnectForm({ project, c, hasOthers, onClose, onDone }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const matches = code.trim().toUpperCase() === project.code.toUpperCase()
  const blocked = c.fileCount
    ? `${files(c.fileCount)} of this project ${c.fileCount === 1 ? 'is' : 'are'} kept in ${c.accountEmail}. Disconnecting it would stop ${c.fileCount === 1 ? 'it' : 'them'} from opening, so this is not allowed.`
    : c.isPrimary && hasOthers
      ? 'This is the Primary Google Drive. Set another account as Primary first, then disconnect this one.'
      : null

  if (blocked) {
    return (
      <div className="space-y-4">
        <Alert tone="warning">{blocked}</Alert>
        {c.fileCount > 0 && (
          <p className="text-sm text-charcoal">
            To stop using it for new files, {c.isPrimary ? 'set another account as Primary' : 'choose “Turn off new uploads” instead'}. The files already in it will keep opening.
          </p>
        )}
        <div className="flex justify-end border-t border-line pt-4">
          <Button onClick={onClose}>OK</Button>
        </div>
      </div>
    )
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!matches) return
    setBusy(true)
    setError(null)
    try {
      await disconnectStorage(project.id, c.id, code.trim())
      onDone()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="text-sm text-charcoal">
        {c.accountEmail} holds no files of this project. After disconnecting, nothing more can be saved there{hasOthers ? '' : ', and nobody can upload to this project until a Google Drive is connected'}.
        Nothing is deleted in Google Drive.
      </p>
      <TextField label={`Type ${project.code} to confirm`} value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" disabled={busy} />
      <Alert>{error}</Alert>
      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" variant="danger" disabled={!matches || busy}>
          {busy ? 'Disconnecting…' : 'Disconnect'}
        </Button>
      </div>
    </form>
  )
}
