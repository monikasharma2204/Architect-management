import Button from './Button'
import Icon from '../icons/Icon'

export default function ErrorState({ message = 'Something went wrong while loading this section.', onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center px-4 py-8 text-center">
      <span className="mb-3 inline-flex size-11 items-center justify-center rounded-full bg-danger-soft text-danger">
        <Icon name="alert" />
      </span>
      <p className="max-w-xs text-sm text-muted">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" icon="refresh" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}
