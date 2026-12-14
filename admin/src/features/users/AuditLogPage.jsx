import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { INPUT } from '../../components/form/formUtils'
import AsyncContent from '../../components/ui/AsyncContent'
import Badge from '../../components/ui/Badge'
import Card from '../../components/ui/Card'
import DataTable from '../../components/ui/DataTable'
import Pagination from '../../components/ui/Pagination'
import SearchInput from '../../components/ui/SearchInput'
import { AUDIT_ACTIONS } from '../../config/access'
import { useAsync } from '../../hooks/useAsync'
import { listAuditLogs } from '../../services/audit.service'
import AccessHeader from './AccessHeader'

const MODULE_FILTERS = [
  { value: 'users', label: 'Users & sign-in' },
  { value: 'roles', label: 'Roles' },
  { value: 'projects', label: 'Projects' },
  { value: 'drawings', label: 'Drawings & documents' },
  { value: 'tasks', label: 'Tasks' },
  { value: 'issues', label: 'Issues' },
]

const dateTime = (value) =>
  new Date(value).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export default function AuditLogPage() {
  const [params, setParams] = useSearchParams()
  const query = {
    search: params.get('search') ?? '',
    moduleKey: params.get('module') ?? '',
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    page: Number(params.get('page')) || 1,
  }
  const state = useAsync(() => listAuditLogs({ ...query, limit: 25 }), JSON.stringify(query))

  const setQuery = useCallback(
    (changes) =>
      setParams((current) => {
        const next = new URLSearchParams(current)
        for (const [name, value] of Object.entries(changes)) {
          if (value) next.set(name, value)
          else next.delete(name)
        }
        if (!('page' in changes)) next.delete('page')
        return next
      }),
    [setParams],
  )
  const onSearch = useCallback((search) => setQuery({ search }), [setQuery])

  const columns = [
    {
      key: 'what',
      header: 'Event',
      primary: true,
      render: (row) => (
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2">
            <Badge tone={/failed|locked|suspended|deactivated|deleted|removed/.test(row.action) ? 'warning' : 'neutral'}>
              {AUDIT_ACTIONS[row.action] ?? row.action.replace(/_/g, ' ')}
            </Badge>
            <span className="text-xs text-muted md:hidden">{dateTime(row.createdAt)}</span>
          </p>
          <p className="mt-1 text-sm text-charcoal">{row.summary}</p>
          {row.metadata && (
            <details className="mt-1 text-xs text-muted">
              <summary className="cursor-pointer select-none">Details</summary>
              <pre className="mt-1 max-w-full overflow-x-auto whitespace-pre-wrap break-all rounded-md bg-ivory p-2 font-mono text-[11px]">
                {JSON.stringify(row.metadata, null, 2)}
              </pre>
            </details>
          )}
        </div>
      ),
    },
    { key: 'who', header: 'By', render: (row) => <span className="text-sm">{row.actor?.name ?? 'System'}</span> },
    { key: 'project', header: 'Project', render: (row) => <span className="text-xs">{row.project ? `${row.project.code} · ${row.project.name}` : '—'}</span> },
    { key: 'when', header: 'When', hideOnMobile: true, className: 'whitespace-nowrap', render: (row) => <span className="text-xs text-muted">{dateTime(row.createdAt)}</span> },
    { key: 'ip', header: 'IP address', hideOnMobile: true, className: 'hidden xl:table-cell', render: (row) => <span className="font-mono text-xs text-muted">{row.ipAddress ?? '—'}</span> },
  ]

  return (
    <div className="space-y-6">
      <AccessHeader />
      <Card className="p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_auto_auto_auto]">
          <SearchInput value={query.search} onChange={onSearch} placeholder="Search events or people" />
          <label className="block">
            <span className="sr-only">Area</span>
            <select value={query.moduleKey} onChange={(e) => setQuery({ module: e.target.value })} className={INPUT}>
              <option value="">All areas</option>
              {MODULE_FILTERS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-xs text-muted">
            From
            <input type="date" value={query.from} max={query.to || undefined} onChange={(e) => setQuery({ from: e.target.value })} className={INPUT} />
          </label>
          <label className="flex items-center gap-2 text-xs text-muted">
            To
            <input type="date" value={query.to} min={query.from || undefined} onChange={(e) => setQuery({ to: e.target.value })} className={INPUT} />
          </label>
        </div>
        <div className="mt-4">
          <AsyncContent state={{ ...state, data: state.data?.data }} empty={{ icon: 'history', title: 'No events found', message: 'Try a different filter or date range.' }}>
            {(rows) => <DataTable caption="Audit log" columns={columns} rows={rows} />}
          </AsyncContent>
          <Pagination meta={state.data?.meta} onPage={(page) => setQuery({ page: String(page) })} />
        </div>
      </Card>
    </div>
  )
}
