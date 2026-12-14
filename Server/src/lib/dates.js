const DAY_MS = 24 * 60 * 60 * 1000

/** Midnight today (server time). */
export function startOfToday() {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  return date
}

export const addDays = (date, days) => new Date(date.getTime() + days * DAY_MS)
