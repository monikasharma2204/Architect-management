import { cn } from '../../utils/cn'

/**
 * Table on medium screens and up, stacked cards on phones (no sideways scrolling).
 * columns: [{ key, header, render(row), className, primary?, hideOnMobile? }]
 * The `primary` column is the card title on phones. `actions(row)` renders a cell on the right.
 */
export default function DataTable({ columns, rows, rowKey = (row) => row.id, actions, onRowClick, caption }) {
  const primary = columns.find((c) => c.primary) ?? columns[0]
  const rest = columns.filter((c) => c !== primary && !c.hideOnMobile)
  const clickable = Boolean(onRowClick)

  return (
    <>
      {/* Phones */}
      <ul className="divide-y divide-line md:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)} className="flex items-start gap-3 py-3">
            <div
              className={cn('min-w-0 flex-1', clickable && 'cursor-pointer')}
              onClick={clickable ? () => onRowClick(row) : undefined}
            >
              <div className="min-w-0">{primary.render(row)}</div>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
                {rest.map((column) => (
                  <div key={column.key} className="contents">
                    <dt className="text-muted">{column.header}</dt>
                    <dd className="min-w-0 text-charcoal">{column.render(row)}</dd>
                  </div>
                ))}
              </dl>
            </div>
            {actions && <div className="shrink-0">{actions(row)}</div>}
          </li>
        ))}
      </ul>

      {/* Tablets and up */}
      <table className="hidden w-full text-left text-sm md:table">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
            {columns.map((column) => (
              <th key={column.key} scope="col" className={cn('px-3 py-2.5 font-medium first:pl-0', column.className)}>
                {column.header}
              </th>
            ))}
            {actions && (
              <th scope="col" className="w-12 px-3 py-2.5">
                <span className="sr-only">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              className={cn('align-middle', clickable && 'cursor-pointer hover:bg-ivory/70')}
              onClick={clickable ? () => onRowClick(row) : undefined}
            >
              {columns.map((column) => (
                <td key={column.key} className={cn('px-3 py-3 first:pl-0', column.className)}>
                  {column.render(row)}
                </td>
              ))}
              {actions && (
                <td className="px-3 py-2 text-right" onClick={(event) => event.stopPropagation()}>
                  {actions(row)}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
