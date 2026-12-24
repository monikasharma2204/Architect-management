import { localParts, toMinutes, weekday } from '../../lib/timezone.js'

/**
 * Status of one person on one day. Only check-in and check-out times are stored; the rest is worked out:
 *
 *   completed          checked in and out
 *   checked_in         checked in today, not out yet
 *   missing_check_out  checked in on an earlier day, never checked out
 *   weekly_off         no record, and a weekly holiday on every one of their projects
 *   not_marked         no record yet today, before the absent cutoff
 *   absent             no record and the cutoff has passed
 *
 * `policies`: the policy of each project the person could mark. With several, the latest cutoff counts, so
 * nobody is called absent too early.
 */
export function dayStatus({ record, date, policies, now = new Date() }) {
  if (record) {
    if (record.checkOutAt) return 'completed'
    return localParts(now, record.timezone).date === date ? 'checked_in' : 'missing_check_out'
  }
  if (policies.length && policies.every((p) => p.weeklyHolidays.includes(weekday(date)))) return 'weekly_off'
  const waiting = policies.some((p) => {
    const local = localParts(now, p.timezone)
    return local.date < date || (local.date === date && local.minutes < toMinutes(p.absentCutoff))
  })
  return waiting ? 'not_marked' : 'absent'
}

export const isLate = (checkInAt, policy) => localParts(checkInAt, policy.timezone).minutes > toMinutes(policy.startTime) + policy.graceMinutes

export const workedMinutes = (record) => (record?.checkOutAt ? Math.floor((record.checkOutAt - record.checkInAt) / 60000) : null)
