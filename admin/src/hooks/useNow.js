import { useEffect, useState } from 'react'

/** Current time that refreshes every `intervalMs`, so "3m ago" labels stay accurate. */
export function useNow(intervalMs = 60000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}
