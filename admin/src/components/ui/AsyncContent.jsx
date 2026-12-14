import EmptyState from './EmptyState'
import ErrorState from './ErrorState'
import { SkeletonRows } from './Skeleton'

/**
 * Renders loading, error and empty states for data from useAsync,
 * and calls `children(data)` once there is something to show.
 */
export default function AsyncContent({ state, isEmpty, empty, loading, children }) {
  const { data, error, isLoading, reload } = state

  if (isLoading && !data) return loading ?? <SkeletonRows />
  if (error) return <ErrorState message={error.message} onRetry={reload} />

  const emptyCheck = isEmpty ?? ((value) => value == null || (Array.isArray(value) && value.length === 0))
  if (emptyCheck(data)) return <EmptyState {...empty} />

  return children(data)
}
