import Dropdown from './Dropdown'
import IconButton from './IconButton'
import Icon from '../icons/Icon'
import { cn } from '../../utils/cn'

/** "⋯" menu for a row. items: [{ label, icon, onClick, tone? }] (falsy items are skipped). */
export default function ActionMenu({ label = 'Actions', items }) {
  const visible = items.filter(Boolean)
  if (!visible.length) return null
  return (
    <Dropdown
      panelClassName="w-56"
      trigger={(props) => <IconButton icon="more" label={label} {...props} />}
    >
      {(close) => (
        <ul>
          {visible.map((item) => (
            <li key={item.label}>
              <button
                type="button"
                onClick={() => {
                  close()
                  item.onClick()
                }}
                className={cn(
                  'flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left text-sm hover:bg-ivory',
                  item.tone === 'danger' ? 'text-danger' : 'text-chocolate',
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
