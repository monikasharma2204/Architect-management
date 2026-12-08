/** Eyebrow label + serif heading (+ optional intro), used at the top of sections. */
export default function SectionTitle({ eyebrow, title, intro, id, tone = 'default', className = 'mb-12' }) {
  const isLight = tone === 'light'

  return (
    <header className={`grid max-w-2xl gap-4 ${className}`}>
      {eyebrow && <p className={`eyebrow ${isLight ? 'text-bronze' : ''}`}>{eyebrow}</p>}
      <h2 id={id} className={`text-title ${isLight ? 'text-ivory' : ''}`}>
        {title}
        <span className="mt-6 block h-px w-14 bg-bronze" aria-hidden="true" />
      </h2>
      {intro && <p className={`text-lg ${isLight ? 'text-cream' : 'text-muted'}`}>{intro}</p>}
    </header>
  )
}
