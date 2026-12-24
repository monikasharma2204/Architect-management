import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../../components/icons/Icon'
import Alert from '../../components/ui/Alert'
import Card from '../../components/ui/Card'
import ErrorState from '../../components/ui/ErrorState'
import { SkeletonRows } from '../../components/ui/Skeleton'
import { useAsync } from '../../hooks/useAsync'
import { useLanguage } from '../../i18n/languageContext'
import LanguageToggle from '../../i18n/LanguageToggle'
import { errorText } from '../../i18n/strings'
import { checkIn, checkOut, getMyAttendance } from '../../services/attendance.service'
import { cn } from '../../utils/cn'
import { formatDay, formatTime, hoursText } from './attendanceDisplay'

const ACTION = 'flex min-h-18 w-full items-center justify-center gap-3 rounded-2xl px-6 text-2xl font-semibold text-white shadow-card transition-colors disabled:cursor-not-allowed disabled:opacity-55'

/**
 * Today's attendance: one large button at a time (Check In, then Check Out). The date and time always come
 * from the Server. `withLanguage` adds the English / Hindi switch where the page has none.
 */
export default function AttendanceCard({ withLanguage, withLink = true, onChanged }) {
  const { t, locale, lang } = useLanguage()
  const state = useAsync(getMyAttendance)
  const [saved, setSaved] = useState(null) // the Server's answer to the last tap
  const [projectId, setProjectId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [done, setDone] = useState(null) // { kind: 'in' | 'out', at }: shows the confirmation
  const sending = useRef(false) // two taps before the button is redrawn must send only one request
  const [holdCheckOut, setHoldCheckOut] = useState(false)
  const today = saved ?? state.data
  const reload = state.reload
  const { now, resync } = useServerClock(today?.now)

  // Refresh when the app comes back to the front, so a page left open overnight shows the new day.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      setSaved(null)
      setDone(null)
      reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [reload])

  // A quick second tap on Check In must not land on Check Out, which takes its place.
  useEffect(() => {
    if (!holdCheckOut) return undefined
    const timer = setTimeout(() => setHoldCheckOut(false), 3000)
    return () => clearTimeout(timer)
  }, [holdCheckOut])

  if (!today) {
    return (
      <Card className="p-6">
        {state.error ? <ErrorState message={errorText(state.error, t)} onRetry={reload} /> : <SkeletonRows rows={3} />}
      </Card>
    )
  }
  if (!today.eligible) return null

  const run = async (kind) => {
    if (sending.current) return
    sending.current = true
    setBusy(true)
    setError(null)
    setDone(null)
    try {
      const next = await (kind === 'in' ? checkIn(projectId || undefined) : checkOut())
      if (kind === 'in') setHoldCheckOut(true)
      setSaved(next)
      resync(next.now)
      setDone({ kind, at: kind === 'in' ? next.record.checkInAt : next.record.checkOutAt })
      onChanged?.()
    } catch (err) {
      setError(errorText(err, t))
      // Already marked, perhaps on another phone: show what is recorded.
      if (err.status === 409) {
        setSaved(null)
        reload()
      }
    } finally {
      sending.current = false
      setBusy(false)
    }
  }

  const { record, projects, status, timezone } = today
  const time = (instant) => formatTime(instant, timezone, locale)
  const several = projects.length > 1
  const soFar = record && !record.checkOutAt ? Math.max(0, Math.floor((now - new Date(record.checkInAt)) / 60000)) : null

  return (
    <Card aria-labelledby="attendance-title" lang={lang} className="overflow-hidden bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-cream/50 px-5 py-4 sm:px-7">
        <div className="flex min-w-0 items-center gap-3">
          <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-white text-bronze-deep shadow-xs">
            <Icon name="calendar-clock" size={26} />
          </span>
          <div className="min-w-0">
            <h2 id="attendance-title" className="text-2xl leading-tight sm:text-[1.75rem]">
              {t('att.title')}
            </h2>
            <p className="text-base text-muted">{formatDay(today.date, locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
          </div>
        </div>
        {withLanguage ? <LanguageToggle /> : <p className="text-xl font-semibold tabular-nums text-chocolate">{time(now)}</p>}
      </div>

      <div className="space-y-5 px-5 py-6 sm:px-7">
        {done && (
          <div role="status" className="flex items-center gap-3 rounded-xl bg-success-soft px-4 py-3 text-lg font-medium text-success">
            <Icon name="check-circle" size={26} className="shrink-0" />
            {t(done.kind === 'in' ? 'att.okIn' : 'att.okOut', { time: time(done.at) })}
          </div>
        )}

        {!record && !projects.length && <Alert tone="warning" className="text-base!">{t('att.noProject')}</Alert>}

        {!record && projects.length > 0 && (
          <>
            {status !== 'not_marked' && <p className="text-base text-muted">{t(status === 'weekly_off' ? 'att.holidayNote' : 'att.lateNote')}</p>}
            {several ? (
              <fieldset disabled={busy}>
                <legend className="text-lg font-medium text-chocolate">{t('att.chooseProject')}</legend>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {projects.map((p) => (
                    <label
                      key={p.id}
                      className={cn(
                        'flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-bronze',
                        projectId === p.id ? 'border-bronze-deep bg-cream/60' : 'border-line-strong bg-white hover:border-bronze',
                      )}
                    >
                      <input type="radio" name="attendance-project" value={p.id} checked={projectId === p.id} onChange={() => { setProjectId(p.id); setError(null) }} className="size-6 shrink-0 accent-bronze-deep" />
                      <ProjectName project={p} />
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : (
              <div className="flex items-center gap-3">
                <Icon name="map-pin" size={24} className="shrink-0 text-bronze-deep" />
                <ProjectName project={projects[0]} />
              </div>
            )}
            <p className="text-lg text-charcoal">{t('att.notYet')}</p>
            <button type="button" disabled={busy || (several && !projectId)} onClick={() => run('in')} className={cn(ACTION, 'bg-success hover:bg-[#2f6236]')}>
              <Icon name="check-circle" size={30} /> {busy ? t('att.saving') : t('att.checkIn')}
            </button>
          </>
        )}

        {record && (
          <>
            <div className="flex items-start gap-3">
              <Icon name={record.checkOutAt ? 'check-circle' : 'clock'} size={28} className={cn('mt-0.5 shrink-0', record.checkOutAt ? 'text-success' : 'text-bronze-deep')} />
              <div className="min-w-0">
                <p className="text-xl font-semibold text-chocolate">{t(record.checkOutAt ? 'att.done' : 'att.working')}</p>
                <p className="text-base text-muted">
                  {record.project.name} · {t(record.checkOutAt ? 'att.doneText' : 'att.workingText')}
                </p>
              </div>
            </div>
            <dl className={cn('grid gap-3', record.checkOutAt ? 'grid-cols-1 min-[26rem]:grid-cols-3' : 'grid-cols-2')}>
              <Figure label={t('att.in')} value={time(record.checkInAt)} />
              {record.checkOutAt && <Figure label={t('att.out')} value={time(record.checkOutAt)} />}
              <Figure label={t(record.checkOutAt ? 'att.total' : 'att.soFar')} value={hoursText(record.workedMinutes ?? soFar, t)} strong />
            </dl>
            {!record.checkOutAt && (
              <button type="button" disabled={busy || holdCheckOut} onClick={() => run('out')} className={cn(ACTION, 'bg-bronze-deep hover:bg-chocolate')}>
                <Icon name="logout" size={30} /> {busy ? t('att.saving') : t('att.checkOut')}
              </button>
            )}
          </>
        )}

        <Alert className="text-base!">{error}</Alert>
        {withLink && (
          <Link to="/my-attendance" className="inline-flex min-h-11 items-center gap-2 text-base font-medium text-bronze-deep hover:text-chocolate">
            {t('att.wrong')} <Icon name="arrow-right" size={18} />
          </Link>
        )}
      </div>
    </Card>
  )
}

function ProjectName({ project }) {
  return (
    <span className="min-w-0">
      <span className="block text-lg font-semibold leading-snug text-chocolate">{project.name}</span>
      <span className="block text-sm text-muted">{[project.location || project.city, project.code].filter(Boolean).join(' · ')}</span>
    </span>
  )
}

function Figure({ label, value, strong }) {
  return (
    <div className={cn('rounded-xl px-4 py-3', strong ? 'bg-cream/70' : 'bg-ivory')}>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums text-chocolate">{value}</dd>
    </div>
  )
}

/** The Server's clock, kept running between requests; a wrong clock on the phone makes no difference. */
function useServerClock(serverNow) {
  const start = useRef(null)
  const [now, setNow] = useState(() => new Date())
  const resync = (value) => {
    start.current = { server: new Date(value).getTime(), local: performance.now() }
    setNow(new Date(value))
  }
  useEffect(() => {
    if (!serverNow) return undefined
    start.current = { server: new Date(serverNow).getTime(), local: performance.now() }
    const tick = () => setNow(new Date(start.current.server + performance.now() - start.current.local))
    tick()
    const timer = setInterval(tick, 10000)
    return () => clearInterval(timer)
  }, [serverNow])
  return { now, resync }
}
