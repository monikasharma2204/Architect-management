import { useState } from 'react'
import Button from '../../components/ui/Button'
import IconButton from '../../components/ui/IconButton'
import ProgressBar from '../../components/ui/ProgressBar'
import Icon from '../../components/icons/Icon'
import { cn } from '../../utils/cn'
import { fileSize } from '../../utils/fileSize'
import { useUploads } from './uploadsContext'

// Every state has words and an icon, never colour alone.
const STATES = {
  starting: { text: 'Checking…', icon: 'clock', tone: 'text-muted' },
  uploading: { text: 'Uploading', icon: 'upload', tone: 'text-chocolate' },
  retrying: { text: 'Connection lost, trying again…', icon: 'refresh', tone: 'text-warning' },
  paused: { text: 'Paused', icon: 'pause', tone: 'text-warning' },
  finishing: { text: 'Saving…', icon: 'clock', tone: 'text-muted' },
  done: { text: 'Uploaded', icon: 'check-circle', tone: 'text-success' },
  failed: { text: 'Not uploaded', icon: 'alert', tone: 'text-danger' },
  cancelled: { text: 'Cancelled', icon: 'close', tone: 'text-muted' },
}

const doneText = (result) =>
  result?.revisionStatus === 'gfc'
    ? `${result.revisionLabel} is now the current GFC drawing.`
    : result?.revisionStatus === 'under_review'
      ? `${result.revisionLabel} has been sent for review.`
      : result?.revisionLabel
        ? `${result.revisionLabel} has been issued.`
        : 'Saved.'

/** Floating list of uploads in progress, bottom-right (full width on phones). */
export default function UploadTray() {
  const { uploads, retry, cancel, dismiss } = useUploads()
  const [open, setOpen] = useState(true)
  if (!uploads.length) return null

  const running = uploads.filter((u) => !['done', 'failed', 'cancelled'].includes(u.status)).length

  return (
    <section
      aria-label="Uploads"
      className="fixed inset-x-2 bottom-2 z-40 rounded-xl border border-line bg-white shadow-lg sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[26rem]"
    >
      <header className="flex items-center gap-2 border-b border-line px-4 py-2">
        <Icon name="upload" size={18} className="text-bronze-deep" />
        <h2 className="flex-1 font-sans text-sm font-semibold text-chocolate">
          {running ? `Uploading ${running} file${running > 1 ? 's' : ''}` : 'Uploads finished'}
        </h2>
        <IconButton icon="chevron-down" label={open ? 'Hide uploads' : 'Show uploads'} onClick={() => setOpen((v) => !v)} className={cn(!open && 'rotate-180')} />
        {!running && <IconButton icon="close" label="Close uploads" onClick={() => uploads.forEach((u) => dismiss(u.id))} />}
      </header>

      {open && (
        <ul className="max-h-[50vh] divide-y divide-line overflow-y-auto scrollbar-thin">
          {uploads.map((u) => {
            const state = STATES[u.status] ?? STATES.uploading
            const pct = u.total ? Math.floor((u.sent / u.total) * 100) : 0
            const active = ['starting', 'uploading', 'retrying', 'finishing'].includes(u.status)
            return (
              <li key={u.id} className="px-4 py-3">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-cream text-bronze-deep">
                    <Icon name="drawing" size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-chocolate" title={u.label ?? u.fileName}>
                      {u.label ?? u.fileName}
                    </p>
                    <p className="truncate text-xs text-muted" title={u.fileName}>
                      {u.fileName} · {fileSize(u.total)}
                    </p>
                    {active || u.status === 'paused' ? (
                      <div className="mt-2 flex items-center gap-2">
                        <ProgressBar value={pct} label={`${u.fileName} upload progress`} className="flex-1" />
                        <span className="w-10 text-right text-xs font-semibold text-chocolate">{pct}%</span>
                      </div>
                    ) : null}
                    <p className={cn('mt-1.5 flex items-start gap-1.5 text-xs', state.tone)} role={u.status === 'failed' ? 'alert' : undefined}>
                      <Icon name={state.icon} size={14} className="mt-px shrink-0" />
                      <span>
                        {u.status === 'done' ? doneText(u.result) : u.error ?? state.text}
                        {u.status === 'uploading' && ` · ${fileSize(u.sent)} of ${fileSize(u.total)}`}
                      </span>
                    </p>
                  </div>
                </div>
                {(active || u.status === 'paused' || u.status === 'failed' || u.status === 'done' || u.status === 'cancelled') && (
                  <div className="mt-2 flex flex-wrap justify-end gap-2">
                    {u.status === 'paused' && (
                      <Button icon="refresh" onClick={() => retry(u.id)}>
                        Try again
                      </Button>
                    )}
                    {(active || u.status === 'paused') && u.status !== 'finishing' && (
                      <Button variant="ghost" onClick={() => cancel(u.id)}>
                        Cancel
                      </Button>
                    )}
                    {['done', 'failed', 'cancelled'].includes(u.status) && (
                      <Button variant="ghost" onClick={() => dismiss(u.id)}>
                        Close
                      </Button>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
