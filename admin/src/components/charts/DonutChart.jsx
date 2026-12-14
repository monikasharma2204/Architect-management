/**
 * Pure SVG donut. `segments` = [{ key, label, value, color }], values in percent (or any unit; they are normalised).
 * The centre shows `centerValue` and `centerLabel`.
 */
export default function DonutChart({ segments, centerValue, centerLabel, size = 176, thickness = 18 }) {
  const radius = (size - thickness) / 2
  const circumference = 2 * Math.PI * radius
  const total = segments.reduce((sum, s) => sum + s.value, 0) || 1
  // Start of each segment along the ring.
  const starts = segments.map((_, i) => segments.slice(0, i).reduce((sum, s) => sum + (s.value / total) * circumference, 0))

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`${centerValue} ${centerLabel}. ${segments.map((s) => `${s.label} ${s.value}%`).join(', ')}`}
      className="shrink-0"
    >
      <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--color-cream)" strokeWidth={thickness} />
        {segments.map((segment, i) => {
          const length = (segment.value / total) * circumference
          const dash = `${Math.max(0, length - 2)} ${circumference}`
          return (
            <circle
              key={segment.key}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={segment.color}
              strokeWidth={thickness}
              strokeDasharray={dash}
              strokeDashoffset={-starts[i]}
            />
          )
        })}
      </g>
      <text x="50%" y="48%" textAnchor="middle" className="fill-chocolate font-serif text-[2.4rem] font-semibold">
        {centerValue}
      </text>
      <text x="50%" y="63%" textAnchor="middle" className="fill-muted text-xs">
        {centerLabel}
      </text>
    </svg>
  )
}
