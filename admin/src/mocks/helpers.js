/** Simulates network latency so loading states are visible during development. */
export const delay = (ms = 350) => new Promise((resolve) => setTimeout(resolve, ms))

const MINUTE = 60 * 1000
const DAY = 24 * 60 * MINUTE

/** ISO time `minutes` before now. */
export const minutesAgo = (minutes) => new Date(Date.now() - minutes * MINUTE).toISOString()

/** ISO date `days` from today (negative = past). */
export const daysFromToday = (days) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10)

/** Keep items for one project, or everything when "all" is selected. */
export const forProject = (items, projectId) =>
  !projectId || projectId === 'all' ? items : items.filter((item) => item.projectId === projectId)
