import Dropdown from './Dropdown'
import IconButton from './IconButton'
import Icon from '../icons/Icon'
import { cn } from '../../utils/cn'

/** "⋯" menu for a row. items: [{ label, icon, onClick, tone? }] (falsy items are skipped). Destructive items sit below a line. */
export default function ActionMenu({ label = 'Actions', items, icon = 'more', triggerClassName }) {
  const visible = items.filter(Boolean)
  if (!visible.length) return null
  return (
    <Dropdown
      panelClassName="w-56"
      trigger={(props) => <IconButton icon={icon} label={label} className={triggerClassName} {...props} />}
    >
      {(close) => (
        <ul>
          {visible.map((item, i) => (
            <li key={item.label} className={cn(i > 0 && item.tone === 'danger' && visible[i - 1].tone !== 'danger' && 'mt-1 border-t border-line pt-1')}>
              <button
                type="button"
                onClick={() => {
                  close()
                  item.onClick()
                }}
                className={cn(
                  'flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left text-sm transition-colors',
                  item.tone === 'danger' ? 'text-danger hover:bg-danger-soft/60' : 'text-chocolate hover:bg-ivory',
                )}
              >
                {item.icon && <Icon name={item.icon} size={18} />}
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dropdown>
  )
}
