import ErrorState from '../../components/ui/ErrorState'

export default function FullPageState({ loading, error, onRetry }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-ivory p-6">
      <p className="font-serif text-3xl font-semibold text-chocolate">Aditya Constructions</p>
      {loading && (
        <p className="mt-3 flex items-center gap-2 text-sm text-muted" role="status">
          <span className="size-4 animate-spin rounded-full border-2 border-bronze border-t-transparent" />
          Loading your workspace…
        </p>
      )}
      {error && <ErrorState message={error.message} onRetry={onRetry} />}
    </div>
  )
}
