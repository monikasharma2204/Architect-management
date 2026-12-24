/** Title block used at the top of every page. `actions` sit on the right (stacked on phones). `compact`: smaller type, for pages with a full toolbar. */
export default function PageHeader({ title, subtitle, actions, compact }) {
  if (compact) {
    return (
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
        <div className="min-w-0">
          <h1 className="text-[1.875rem] leading-tight">{title}</h1>
          {subtitle && <p className="text-[0.8125rem] text-muted">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">{actions}</div>}
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-3xl leading-tight sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted sm:text-base">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </div>
  )
}
