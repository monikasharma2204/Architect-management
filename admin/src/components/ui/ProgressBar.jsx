import { cn } from '../../utils/cn'

const TONES = {
  success: 'bg-success',
  warning: 'bg-[#d9a23a]',
  danger: 'bg-danger',
  bronze: 'bg-bronze',
  info: 'bg-info',
}

export default function ProgressBar({ value = 0, tone = 'bronze', label, className }) {
  const clamped = Math.min(100, Math.max(0, value))
  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn('h-2 w-full overflow-hidden rounded-full bg-cream', className)}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-700 ease-elegant', TONES[tone] ?? TONES.bronze)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  )
}
