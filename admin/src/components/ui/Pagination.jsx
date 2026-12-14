import Button from './Button'

/** "1–20 of 57" with previous / next. `meta` is the Server's { page, limit, total, pages }. */
export default function Pagination({ meta, onPage }) {
  if (!meta || meta.total <= meta.limit) return null
  const from = (meta.page - 1) * meta.limit + 1
  const to = Math.min(meta.total, meta.page * meta.limit)
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3 pt-4 text-xs text-muted">
      <span>
        {from}–{to} of {meta.total}
      </span>
      <span className="flex gap-2">
        <Button variant="outline" size="sm" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
          Previous
        </Button>
        <Button variant="outline" size="sm" disabled={meta.page >= meta.pages} onClick={() => onPage(meta.page + 1)}>
          Next
        </Button>
      </span>
    </nav>
  )
}
