import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Icon from '../../components/icons/Icon'
import AsyncContent from '../../components/ui/AsyncContent'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import EmptyState from '../../components/ui/EmptyState'
import IconButton from '../../components/ui/IconButton'
import { useToast } from '../../components/ui/toastContext'
import { useAsync } from '../../hooks/useAsync'
import { useLanguage } from '../../i18n/languageContext'
import LanguageToggle from '../../i18n/LanguageToggle'
import PageHeader from '../../layouts/PageHeader'
import { getMyAttendance, getMyHistory } from '../../services/attendance.service'
import { useSession } from '../auth/sessionContext'
import AttendanceCard from './AttendanceCard'
import { DAY_TONE, formatDay, formatTime, hoursText } from './attendanceDisplay'
import CorrectionModal from './CorrectionModal'

const CORRECTION_TONE = { pending: 'warning', approved: 'success', rejected: 'danger' }
const shiftMonth = (month, by) => {
  const [year, m] = month.split('-').map(Number)
  return new Date(Date.UTC(year, m - 1 + by, 1)).toISOString().slice(0, 7)
}

/** A person's own attendance: today, then one month at a time, and their correction requests. */
export default function MyAttendancePage() {
  const { portal, attendance } = useSession()
  const { t, lang, locale } = useLanguage()
  const { notify } = useToast()
  const [params, setParams] = useSearchParams()
  const asked = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.get('month') ?? '') ? params.get('month') : undefined
  const history = useAsync(() => (attendance.eligible ? getMyHistory(asked) : null), asked)
  const mine = useAsync(() => (attendance.eligible ? getMyAttendance() : null))
  const [fixing, setFixing] = useState(null)

  if (!attendance.eligible) {
    return (
      <Card className="py-10">
        <EmptyState icon="calendar-clock" title={t('att.notEnabled')} message={t('att.notEnabledText')} />
      </Card>
    )
  }

  const data = history.data
  const month = asked ?? data?.month
  const go = (by) => setParams({ month: shiftMonth(month, by) }, { replace: true })
  const day = (date) => formatDay(date, locale)

  return (
    <div lang={lang} className="mx-auto max-w-4xl space-y-6">
      <PageHeader title={t('att.pageTitle')} subtitle={t('att.pageText')} actions={<LanguageToggle className={portal === 'admin' ? undefined : 'sm:hidden'} />} />
      <AttendanceCard withLink={false} onChanged={history.reload} />

      <Card className="bg-white p-5 sm:p-7">
        <div className="flex items-center justify-between gap-2">
          <IconButton icon="chevrons-left" label={t('att.prevMonth')} disabled={!month} onClick={() => go(-1)} className="border border-line-strong" />
          <h2 aria-live="polite" className="text-center text-2xl">
            {month && formatDay(`${month}-01`, locale, { month: 'long', year: 'numeric' })}
          </h2>
          <IconButton
            icon="chevrons-right"
            label={t('att.nextMonth')}
            disabled={!data || month >= data.today.slice(0, 7)}
            onClick={() => go(1)}
            className="border border-line-strong disabled:opacity-40"
          />
        </div>

        <AsyncContent state={history}>
          {({ summary, days, today }) => (
            <>
              <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Tile label={t('att.daysPresent')} value={summary.present} />
                <Tile label={t('att.total')} value={hoursText(summary.workedMinutes, t)} />
                <Tile label={t('att.daysAbsent')} value={summary.absent} />
                <Tile label={t('att.missing')} value={summary.missingCheckOut} />
              </dl>
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-xl">{t('att.days')}</h3>
                <Button variant="outline" icon="edit" className="text-base!" onClick={() => setFixing({ date: today })}>
                  {t('fix.button')}
                </Button>
              </div>
              {days.length ? (
                <ul className="mt-3 divide-y divide-line">
                  {days.map((d) => (
                    <li key={d.date} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
                      <p className="w-28 shrink-0 text-base font-semibold text-chocolate">{day(d.date)}</p>
                      <div className="min-w-0 flex-1 basis-52">
                        <p className="flex flex-wrap gap-1.5">
                          <Badge tone={DAY_TONE[d.status]} className="text-sm!">{t(`day.${d.status}`)}</Badge>
                          {d.record?.isLate && <Badge tone="warning" className="text-sm!">{t('att.late')}</Badge>}
                          {d.record?.isCorrected && <Badge className="text-sm!">{t('att.corrected')}</Badge>}
                          {d.correctionPending && <Badge tone="warning" className="text-sm!">{t('att.pending')}</Badge>}
                        </p>
                        {d.record && (
                          <p className="mt-1.5 text-base text-charcoal">
                            <span className="tabular-nums">
                              {formatTime(d.record.checkInAt, d.record.timezone, locale)} – {formatTime(d.record.checkOutAt, d.record.timezone, locale)}
                            </span>
                            {d.record.workedMinutes != null && <strong className="ml-2 font-semibold text-chocolate">{hoursText(d.record.workedMinutes, t)}</strong>}
                            <span className="block text-sm text-muted">{d.record.project.name}</span>
                          </p>
                        )}
                      </div>
                      {d.status !== 'weekly_off' && !d.correctionPending && (
                        <Button variant="ghost" icon="edit" className="text-base! text-bronze-deep" onClick={() => setFixing(d)}>
                          {t('fix.short')} <span className="sr-only">{day(d.date)}</span>
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState icon="calendar" title={t('att.noDays')} />
              )}
            </>
          )}
        </AsyncContent>
      </Card>

      {data?.corrections.length > 0 && (
        <Card className="bg-white p-5 sm:p-7">
          <h2 className="text-2xl">{t('fix.list')}</h2>
          <ul className="mt-3 divide-y divide-line">
            {data.corrections.map((c) => (
              <li key={c.id} className="py-4">
                <p className="flex flex-wrap items-center gap-2 text-base font-semibold text-chocolate">
                  <Icon name="calendar" size={18} /> {day(c.date)}
                  <Badge tone={CORRECTION_TONE[c.status]} className="text-sm!">{t(`fix.${c.status}`)}</Badge>
                </p>
                <p className="mt-1 text-base text-charcoal">{c.reason}</p>
                {c.decisionNote && (
                  <p className="mt-1 text-sm text-muted">
                    {c.decidedBy?.name}: {c.decisionNote}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <CorrectionModal
        day={fixing}
        today={data?.today}
        projects={mine.data?.projects ?? []}
        onClose={() => setFixing(null)}
        onSent={() => {
          setFixing(null)
          notify(t('fix.sent'))
          history.reload()
        }}
      />
    </div>
  )
}

function Tile({ label, value }) {
  return (
    <div className="rounded-xl bg-ivory px-4 py-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-0.5 text-xl font-semibold tabular-nums text-chocolate">{value}</dd>
    </div>
  )
}
