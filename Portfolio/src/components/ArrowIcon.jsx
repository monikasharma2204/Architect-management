/** Thin right arrow used by "View Project" links. Inherits the text colour. */
export default function ArrowIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 24 12" fill="none" aria-hidden="true" className={`h-3 w-6 ${className}`}>
      <path d="M0 6h22.5M17.5 1l5 5-5 5" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  )
}
