const DAY_MS = 24 * 60 * 60 * 1000

/** "Good Morning" / "Good Afternoon" / "Good Evening" from the local hour. */
export function greeting(date = new Date()) {
  const hour = date.getHours()
  if (hour < 12) return 'Good Morning'
  if (hour < 17) return 'Good Afternoon'
  return 'Good Evening'
}

/** "12 Dec 2026, Sat" — the format used in the reference. */
export function formatLongDate(date = new Date()) {
  const d = new Date(date)
  const day = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  const weekday = d.toLocaleDateString('en-GB', { weekday: 'short' })
  return `${day}, ${weekday}`
}

/** "12 Dec 2026" */
export function formatDate(date) {
  if (!date) return ''
  return new Date(date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

/** "just now", "3m ago", "2 hrs ago", "Yesterday", "4 days ago", then a date. */
export function relativeTime(date, now = Date.now()) {
  const diff = Math.max(0, now - new Date(date).getTime())
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} ${hours === 1 ? 'hr' : 'hrs'} ago`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return formatDate(date)
}

/** Whole days between a past due date and today (0 when not overdue). */
export function daysOverdue(dueDate, now = Date.now()) {
  const due = new Date(dueDate)
  due.setHours(23, 59, 59, 999)
  return Math.max(0, Math.ceil((now - due.getTime()) / DAY_MS))
}

export function pluralize(count, singular, plural = `${singular}s`) {
  return count === 1 ? singular : plural
}
