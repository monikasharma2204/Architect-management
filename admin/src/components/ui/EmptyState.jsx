import Icon from '../icons/Icon'

export default function EmptyState({ icon = 'inbox', title = 'Nothing here yet', message }) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
      <span className="mb-3 inline-flex size-11 items-center justify-center rounded-full bg-cream text-bronze-deep">
        <Icon name={icon} />
      </span>
      <p className="font-medium text-chocolate">{title}</p>
      {message && <p className="mt-1 max-w-xs text-xs text-muted">{message}</p>}
    </div>
  )
}
