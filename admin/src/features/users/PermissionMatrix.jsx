import { actionLabel } from '../../config/access'
import { cn } from '../../utils/cn'

/**
 * Permission checkboxes grouped by module, built from the Server's catalogue (GET /modules).
 * `value` is a Set of permission keys; `onChange` receives the new Set.
 */
export default function PermissionMatrix({ catalogue, value, onChange, disabled }) {
  const toggle = (key) => {
    const next = new Set(value)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    onChange(next)
  }
  const toggleModule = (module, on) => {
    const next = new Set(value)
    for (const p of module.permissions) {
      if (on) next.add(p.key)
      else next.delete(p.key)
    }
    onChange(next)
  }

  return (
    <div className="divide-y divide-line rounded-xl border border-line">
      {catalogue.map((module) => {
        const held = module.permissions.filter((p) => value.has(p.key)).length
        const all = held === module.permissions.length
        return (
          <fieldset key={module.key} disabled={disabled} className="px-3 py-3 sm:px-4">
            <div className="flex items-center justify-between gap-3">
              <legend className="text-sm font-semibold text-chocolate">
                {module.name}
                {!module.isEnabled && <span className="ml-2 text-xs font-normal text-muted">(switched off)</span>}
              </legend>
              <button
                type="button"
                onClick={() => toggleModule(module, !all)}
                className="min-h-9 shrink-0 rounded-md px-2 text-xs font-medium text-bronze-deep hover:bg-cream/60 disabled:opacity-50"
              >
                {all ? 'Clear' : 'Select all'}
              </button>
            </div>
            <div className="mt-1 flex flex-wrap gap-2">
              {module.permissions.map((p) => {
                const on = value.has(p.key)
                return (
                  <label
                    key={p.key}
                    className={cn(
                      'inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border px-3 text-xs transition-colors',
                      on ? 'border-chocolate bg-chocolate text-ivory' : 'border-line-strong bg-white text-chocolate hover:bg-cream/60',
                      disabled && 'cursor-not-allowed opacity-70',
                    )}
                  >
                    <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(p.key)} />
                    {actionLabel(p.action)}
                  </label>
                )
              })}
            </div>
          </fieldset>
        )
      })}
    </div>
  )
}
