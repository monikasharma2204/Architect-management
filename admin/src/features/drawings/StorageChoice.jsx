import { SelectField } from '../../components/form/Field'
import { storageSize } from '../../utils/fileSize'
import { uploadTargets } from './storageTargets'

/**
 * "Save to": which connected Google Drive this one upload goes to. Shown only to people who manage
 * storage, and only when there is more than one to choose from. Everyone else uploads to the Primary.
 */
export default function StorageChoice({ storage, value, onChange }) {
  const targets = uploadTargets(storage)
  if (!targets.length || (targets.length === 1 && targets[0].isPrimary)) return null
  return (
    <SelectField
      label="Save to"
      hint="Only for this upload. Other uploads keep going to the Primary Google Drive."
      value={value}
      onChange={(event) => onChange(event.target.value)}
      options={targets.map((c) => ({
        value: c.id,
        label: [c.accountEmail, c.isPrimary && 'Primary', c.quota?.availableBytes != null && `${storageSize(c.quota.availableBytes)} free`].filter(Boolean).join(' · '),
      }))}
    />
  )
}
