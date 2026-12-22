import Icon from '../../components/icons/Icon'
import { cn } from '../../utils/cn'

// A small coloured tile with the file type in letters, so the type never depends on colour alone.
const TYPES = {
  pdf: { label: 'PDF', className: 'bg-danger-soft text-danger' },
  dwg: { label: 'DWG', className: 'bg-info-soft text-info' },
  dxf: { label: 'DXF', className: 'bg-info-soft text-info' },
  doc: { label: 'DOC', className: 'bg-info-soft text-info' },
  docx: { label: 'DOC', className: 'bg-info-soft text-info' },
  xls: { label: 'XLS', className: 'bg-success-soft text-success' },
  xlsx: { label: 'XLS', className: 'bg-success-soft text-success' },
  jpg: { label: 'JPG', className: 'bg-cream text-bronze-deep' },
  jpeg: { label: 'JPG', className: 'bg-cream text-bronze-deep' },
  png: { label: 'PNG', className: 'bg-cream text-bronze-deep' },
  webp: { label: 'IMG', className: 'bg-cream text-bronze-deep' },
}

export default function FileTypeIcon({ extension, className }) {
  const type = TYPES[extension?.toLowerCase()]
  if (!type) {
    return (
      <span aria-hidden="true" className={cn('inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-ivory text-muted', className)}>
        <Icon name="document" size={18} />
      </span>
    )
  }
  return (
    <span
      className={cn('inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-[0.65rem] font-bold tracking-wide', type.className, className)}
      title={`${type.label} file`}
    >
      <span aria-hidden="true">{type.label}</span>
      <span className="sr-only">{type.label} file</span>
    </span>
  )
}
