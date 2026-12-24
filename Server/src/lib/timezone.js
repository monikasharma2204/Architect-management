/** Calendar dates and clock times in a named timezone, using the built-in Intl data. */
const formatters = new Map()
function formatter(timeZone) {
  if (!formatters.has(timeZone)) {
    formatters.set(
      timeZone,
      new Intl.DateTimeFormat('en-CA', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    )
  }
  return formatters.get(timeZone)
}

export function isTimezone(value) {
  try {
    formatter(value)
    return true
  } catch {
    return false
  }
}

/** { date: "2026-12-24", time: "09:30", minutes: 570 } of an instant in `timeZone`. */
export function localParts(instant, timeZone) {
  const p = Object.fromEntries(formatter(timeZone).formatToParts(instant).map(({ type, value }) => [type, value]))
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, minutes: Number(p.hour) * 60 + Number(p.minute), seconds: Number(p.second) }
}

export const toMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))

/** The instant of a local date and "HH:mm" in `timeZone`. */
export function zonedInstant(date, time, timeZone) {
  const wanted = Date.parse(`${date}T${time}:00Z`)
  const offsetAt = (ms) => {
    const local = localParts(new Date(ms), timeZone)
    return Date.parse(`${local.date}T${local.time}:00Z`) - (ms - (ms % 60000))
  }
  const guess = wanted - offsetAt(wanted)
  return new Date(wanted - offsetAt(guess)) // second pass for days when the clock changes
}

/** Date-only values are stored as midnight UTC. */
export const dateValue = (date) => new Date(`${date}T00:00:00Z`)
export const dateKey = (value) => value.toISOString().slice(0, 10)
export const weekday = (date) => dateValue(date).getUTCDay()
