import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { cn } from '../../utils/cn'
import Icon from '../icons/Icon'
import { Field } from './Field'
import { INPUT } from './formUtils'

const MAX_SHOWN = 80

/** Matches starting with the text first, then matches anywhere; case-insensitive. */
function filterOptions(options, text) {
  const q = text.trim().toLowerCase()
  if (!q) return options
  const starts = []
  const contains = []
  for (const option of options) {
    const label = option.toLowerCase()
    if (label.startsWith(q)) starts.push(option)
    else if (label.includes(q)) contains.push(option)
  }
  return [...starts, ...contains]
}

/**
 * Searchable dropdown (ARIA combobox). Type to filter, arrow keys to move, Enter to pick, Escape to close.
 * `options` are strings. With `allowCustom`, text that is not in the list can be used as typed.
 */
export default function Combobox({ label, value, onChange, options, placeholder, hint, error, required, disabled, allowCustom, emptyText = 'No matches', className }) {
  const listId = useId()
  const rootRef = useRef(null)
  const listRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [text, setText] = useState(value ?? '')
  const [active, setActive] = useState(0)
  const [prevValue, setPrevValue] = useState(value)

  // Show the chosen value whenever it changes from outside (e.g. City reset when State changes).
  if (value !== prevValue) {
    setPrevValue(value)
    setText(value ?? '')
  }

  const matches = useMemo(() => filterOptions(options, open && text !== value ? text : ''), [options, open, text, value])
  const typed = text.trim()
  const showCustom = allowCustom && typed && !options.some((o) => o.toLowerCase() === typed.toLowerCase())
  const items = [...matches.slice(0, MAX_SHOWN), ...(showCustom ? [{ custom: typed }] : [])]

  useEffect(() => {
    if (!open) return undefined
    const onPointer = (event) => {
      if (!rootRef.current?.contains(event.target)) close()
    }
    document.addEventListener('pointerdown', onPointer)
    return () => document.removeEventListener('pointerdown', onPointer)
  })

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  function close() {
    setOpen(false)
    setText(value ?? '')
  }

  function pick(item) {
    const next = typeof item === 'string' ? item : item.custom
    setOpen(false)
    setText(next)
    if (next !== value) onChange(next)
  }

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) return setOpen(true)
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((i) => (items.length ? (i + step + items.length) % items.length : 0))
    } else if (event.key === 'Enter' && open) {
      event.preventDefault()
      if (items[active]) pick(items[active])
    } else if (event.key === 'Escape' && open) {
      event.stopPropagation()
      close()
    } else if (event.key === 'Tab' && open) {
      close()
    }
  }

  return (
    <Field label={label} hint={hint} error={error} required={required} className={className}>
      {(props) => (
        <div ref={rootRef} className="relative">
          <input
            {...props}
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && items[active] ? `${listId}-${active}` : undefined}
            autoComplete="off"
            value={text}
            placeholder={placeholder}
            disabled={disabled}
            onChange={(e) => {
              setText(e.target.value)
              setActive(0)
              setOpen(true)
            }}
            onFocus={(e) => {
              e.target.select()
              setOpen(true)
              setActive(0)
            }}
            onKeyDown={onKeyDown}
            className={cn(INPUT, 'pr-16')}
          />
          {value && !disabled && (
            <button
              type="button"
              tabIndex={-1}
              aria-label={`Clear ${label}`}
              onClick={() => {
                setText('')
                onChange('')
              }}
              className="absolute right-8 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:bg-cream/70 hover:text-chocolate"
            >
              <Icon name="close" size={14} />
            </button>
          )}
          <Icon name="chevron-down" size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
          {open && !disabled && (
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              aria-label={label}
              className="absolute left-0 right-0 top-full z-50 mt-1 max-h-60 overflow-y-auto rounded-lg border border-line bg-white p-1 shadow-card"
            >
              {items.length === 0 && <li className="px-3 py-2 text-sm text-muted">{emptyText}</li>}
              {items.map((item, index) => {
                const labelText = typeof item === 'string' ? item : `Use “${item.custom}”`
                const selected = typeof item === 'string' && item === value
                return (
                  <li
                    key={typeof item === 'string' ? item : `custom:${item.custom}`}
                    id={`${listId}-${index}`}
                    data-index={index}
                    role="option"
                    aria-selected={selected}
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => pick(item)}
                    onPointerMove={() => setActive(index)}
                    className={cn(
                      'flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-md px-3 text-sm',
                      index === active ? 'bg-cream/70 text-chocolate' : 'text-charcoal',
                      typeof item !== 'string' && 'italic text-bronze-deep',
                    )}
                  >
                    {labelText}
                    {selected && <Icon name="check-circle" size={16} className="text-bronze-deep" />}
                  </li>
                )
              })}
              {matches.length > MAX_SHOWN && <li className="px-3 py-2 text-xs text-muted">Keep typing to see more ({matches.length - MAX_SHOWN} more)</li>}
            </ul>
          )}
        </div>
      )}
    </Field>
  )
}
