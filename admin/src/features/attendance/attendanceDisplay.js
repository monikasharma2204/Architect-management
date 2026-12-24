/** Badge colours for a day's status (Server: attendance.rules.js). */
export const DAY_TONE = {
  completed: 'success',
  checked_in: 'bronze',
  not_marked: 'neutral',
  absent: 'danger',
  missing_check_out: 'warning',
  weekly_off: 'info',
  elsewhere: 'info',
}

export const formatTime = (instant, timeZone, locale = 'en-IN') =>
  instant ? new Date(instant).toLocaleTimeString(locale, { timeZone, hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase() : '—'

/** "2026-12-24" as a readable date; the value has no time, so it is never shifted by a timezone. */
export const formatDay = (date, locale = 'en-IN', options = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString(locale, { timeZone: 'UTC', ...options })

/** "09:30" of an instant in the project's timezone, for a time field. */
export const timeValue = (instant, timeZone) => (instant ? new Date(instant).toLocaleTimeString('en-GB', { timeZone, hour: '2-digit', minute: '2-digit' }) : '')

export const hoursText = (minutes, t) => (minutes == null ? '—' : t('common.hoursMinutes', { h: Math.floor(minutes / 60), m: minutes % 60 }))
export const shortHours = (minutes) => (minutes == null ? '—' : `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`)
