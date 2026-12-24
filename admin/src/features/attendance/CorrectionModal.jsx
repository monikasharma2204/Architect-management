import { useState } from 'react'
import { SelectField, TextAreaField, TextField } from '../../components/form/Field'
import { formErrors } from '../../components/form/formUtils'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { useLanguage } from '../../i18n/languageContext'
import { errorText } from '../../i18n/strings'
import { requestCorrection } from '../../services/attendance.service'
import { timeValue } from './attendanceDisplay'

const BIG = 'min-h-12! text-base!'

/**
 * Ask an administrator to add or change the times of one day. `day` is null (closed) or { date, record }.
 * With a record the date is fixed and the recorded times are filled in; otherwise the person picks the date.
 */
export default function CorrectionModal({ day, today, projects, onClose, onSent }) {
  const { t } = useLanguage()
  return (
    <Modal open={Boolean(day)} title={t('fix.title')} subtitle={t('fix.text')} onClose={onClose}>
      {day && <CorrectionForm key={day.date} day={day} today={today} projects={projects} onClose={onClose} onSent={onSent} />}
    </Modal>
  )
}

function CorrectionForm({ day, today, projects, onClose, onSent }) {
  const { t } = useLanguage()
  const { record } = day
  const [values, setValues] = useState({
    workDate: day.date,
    projectId: '',
    checkIn: record ? timeValue(record.checkInAt, record.timezone) : '',
    checkOut: record ? timeValue(record.checkOutAt, record.timezone) : '',
    reason: '',
  })
  const [error, setError] = useState(null)
  const [missing, setMissing] = useState(false)
  const [busy, setBusy] = useState(false)
  const { fields } = formErrors(error)
  const set = (name) => (event) => setValues((v) => ({ ...v, [name]: event.target.value }))
  const chooseProject = !record && projects.length > 1

  const submit = async (event) => {
    event.preventDefault()
    setError(null)
    const incomplete = !values.workDate || !values.checkIn || values.reason.trim().length < 5
    setMissing(incomplete)
    if (incomplete) return
    setBusy(true)
    try {
      await requestCorrection({ ...values, projectId: values.projectId || undefined, checkOut: values.checkOut || null })
      onSent()
    } catch (err) {
      setError(err)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <TextField label={t('fix.date')} type="date" max={today} required value={values.workDate} onChange={set('workDate')} error={fields.workDate} disabled={Boolean(record)} inputClassName={BIG} />
      {chooseProject && (
        <SelectField label={t('fix.chooseProject')} required value={values.projectId} onChange={set('projectId')} placeholder="—" options={projects.map((p) => ({ value: p.id, label: p.name }))} />
      )}
      <div className="grid grid-cols-2 gap-3">
        <TextField label={t('fix.in')} type="time" required value={values.checkIn} onChange={set('checkIn')} error={fields.checkIn} inputClassName={BIG} />
        <TextField label={t('fix.out')} type="time" value={values.checkOut} onChange={set('checkOut')} error={fields.checkOut} inputClassName={BIG} />
      </div>
      <TextAreaField label={t('fix.reason')} required maxLength={500} value={values.reason} onChange={set('reason')} error={fields.reason} hint={t('fix.reasonHint')} />
      <Alert>{missing ? t('fix.missing') : error && !Object.keys(fields).length ? errorText(error, t) : null}</Alert>
      <div className="flex flex-col-reverse gap-3 border-t border-line pt-4 sm:flex-row sm:justify-end">
        <Button variant="outline" className="text-base!" onClick={onClose} disabled={busy}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" className="text-base!" disabled={busy}>
          {busy ? t('att.saving') : t('fix.send')}
        </Button>
      </div>
    </form>
  )
}
