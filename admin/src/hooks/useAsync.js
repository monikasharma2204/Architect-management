import { useCallback, useEffect, useMemo, useState } from 'react'

/**
 * Runs an async loader and returns { data, error, isLoading, reload }.
 * Re-runs when `key` changes (pass e.g. the selected project id); `reload()` runs it again (used by "Try again").
 * Previous data stays visible while reloading, and late responses from an
 * earlier request are ignored, so fast project switching never shows stale data.
 */
export function useAsync(loader, key) {
  const [attempt, setAttempt] = useState(0)
  // A new object whenever the request changes; results are tagged with it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const request = useMemo(() => ({}), [key, attempt])
  const [result, setResult] = useState({ request: null, data: undefined, error: null })

  useEffect(() => {
    let current = true
    Promise.resolve()
      .then(loader)
      .then(
        (data) => current && setResult({ request, data, error: null }),
        (error) => current && setResult((prev) => ({ request, data: prev.data, error })),
      )
    return () => {
      current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  const isLoading = result.request !== request
  return {
    data: result.error && !isLoading ? undefined : result.data,
    error: isLoading ? null : result.error,
    isLoading,
    reload,
  }
}
