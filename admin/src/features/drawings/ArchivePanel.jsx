import { useCallback, useState } from 'react'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import DataTable from '../../components/ui/DataTable'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Pagination from '../../components/ui/Pagination'
import SearchInput from '../../components/ui/SearchInput'
import { SkeletonRows } from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/toastContext'
import { useAsync } from '../../hooks/useAsync'
import { listArchive } from '../../services/drawings.service'
import { cn } from '../../utils/cn'
import { formatDate } from '../../utils/date'
import LifecycleDialogs from './LifecycleDialogs'

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Archived records and the Trash (Principal Admin and Admins with the permissions).
 * Archived: restore or Move to Trash. Trash: recover while Google still keeps the files (30 days).
 */
export default function ArchivePanel({ project, canTrash, onChanged }) {
  const [status, setStatus] = useState('archived')
  const [query, setQuery] = useState({ q: '', page: 1 })
  const [action, setAction] = useState(null)
  const [version, setVersion] = useState(0)
  const { notify } = useToast()
  const list = useAsync(() => listArchive(project.id, { status, ...query }), `${project.id}|${status}|${JSON.stringify(query)}|${version}`)
  const setSearch = useCallback((q) => setQuery({ q, page: 1 }), [])
  const rows = list.data?.data ?? []

  const columns = [
    {
      key: 'name',
      header: status === 'archived' ? 'Archived record' : 'In Trash',
      primary: true,
      render: (d) => (
        <div className="min-w-0">
          <p className="font-semibold text-chocolate">{d.docNumber ?? d.title}</p>
          {d.docNumber && <p className="line-clamp-2 text-sm text-charcoal">{d.title}</p>}
          <p className="text-xs text-muted">
            {d.kind === 'drawing' ? (d.discipline?.name ?? 'Drawing') : 'Document'} · {d.revisionCount} version{d.revisionCount === 1 ? '' : 's'}
            {d.wasGfc && ' · was GFC'}
          </p>
        </div>
      ),
    },
    {
      key: 'when',
      header: status === 'archived' ? 'Archived' : 'Moved to Trash',
      render: (d) => (
        <div className="text-sm">
          <p className="text-charcoal">{formatDate(status === 'archived' ? d.archivedAt : d.deletedAt)}</p>
          <p className="text-xs text-muted">by {(status === 'archived' ? d.archivedBy : d.deletedBy)?.name ?? '—'}</p>
        </div>
      ),
    },
    {
      key: 'reason',
      header: 'Reason',
      render: (d) => <span className="line-clamp-3 text-sm text-charcoal">{(status === 'archived' ? d.archiveReason : d.deleteReason) || '—'}</span>,
    },
    status === 'deleted' && {
      key: 'recover',
      header: 'Can be recovered',
      render: (d) => {
        const days = Math.ceil((new Date(d.recoverableUntil) - Date.now()) / DAY_MS)
        return days > 0 ? (
          <Badge tone={days <= 7 ? 'warning' : 'neutral'}>
            {days} day{days === 1 ? '' : 's'} left
          </Badge>
        ) : (
          <Badge tone="danger">Google may have removed it</Badge>
        )
      },
    },
  ].filter(Boolean)

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div role="group" aria-label="Show" className="inline-flex rounded-lg border border-line bg-ivory p-1">
          {[
            { key: 'archived', label: 'Archived' },
            canTrash && { key: 'deleted', label: 'Trash' },
          ]
            .filter(Boolean)
            .map((t) => (
              <button
                key={t.key}
                type="button"
                aria-pressed={status === t.key}
                onClick={() => {
                  setStatus(t.key)
                  setQuery({ q: '', page: 1 })
                }}
                className={cn('min-h-10 rounded-md px-4 text-sm font-medium', status === t.key ? 'bg-white text-chocolate shadow-sm' : 'text-muted hover:text-chocolate')}
              >
                {t.label}
              </button>
            ))}
        </div>
        <SearchInput value={query.q} onChange={setSearch} placeholder="Search number or name" className="md:w-72" />
      </div>
      <p className="mt-3 text-sm text-muted">
        {status === 'archived'
          ? 'Archived drawings and documents are hidden from the team and kept until someone moves them to the Trash.'
          : 'Files in the Trash stay in the project’s Google Drive Trash for 30 days, then Google removes them. The records and history are always kept.'}
      </p>

      <div className="mt-4">
        {list.error ? (
          <ErrorState message={list.error.message} onRetry={list.reload} />
        ) : !list.data ? (
          <SkeletonRows rows={4} />
        ) : rows.length ? (
          <>
            <DataTable
              caption={status === 'archived' ? 'Archived records' : 'Records in the Trash'}
              columns={columns}
              rows={rows}
              actions={(d) => (
                <div className="flex flex-col gap-2 sm:flex-row">
                  {d.actions.restore && (
                    <Button size="sm" variant="outline" icon="refresh" onClick={() => setAction({ type: 'restore', doc: d })}>
                      Restore
                    </Button>
                  )}
                  {d.actions.delete && (
                    <Button size="sm" variant="ghost" icon="trash" className="text-danger" onClick={() => setAction({ type: 'trash', doc: d })}>
                      Move to Trash
                    </Button>
                  )}
                  {d.actions.recover && (
                    <Button size="sm" variant="outline" icon="refresh" onClick={() => setAction({ type: 'recover', doc: d })}>
                      Recover
                    </Button>
                  )}
                </div>
              )}
            />
            <Pagination meta={list.data.meta} onPage={(page) => setQuery((cur) => ({ ...cur, page }))} />
          </>
        ) : (
          <EmptyState
            icon={status === 'archived' ? 'archive' : 'trash'}
            title={query.q ? 'Nothing matches' : status === 'archived' ? 'Nothing archived' : 'The Trash is empty'}
            message={status === 'archived' ? 'Drawings and documents you archive will appear here.' : 'Records moved to the Trash will appear here.'}
          />
        )}
      </div>

      <LifecycleDialogs
        action={action}
        onClose={() => setAction(null)}
        onDone={(message) => {
          setAction(null)
          notify(message)
          setVersion((v) => v + 1)
          onChanged?.()
        }}
      />
    </Card>
  )
}
