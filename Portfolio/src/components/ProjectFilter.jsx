/**
 * Category tabs for the Our Work page. The active tab is drawn in chocolate with a bronze rule
 * that slides in underneath; each tab shows how many projects it holds.
 */
export default function ProjectFilter({ categories, active, onSelect, counts = {} }) {
  return (
    <div
      className="flex flex-wrap gap-x-[clamp(1.5rem,1rem+2vw,3rem)] gap-y-3"
      role="group"
      aria-label="Filter projects by category"
    >
      {categories.map((category) => {
        const isActive = category === active
        return (
          <button
            key={category}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelect(category)}
            className={`group relative flex min-h-11 cursor-pointer items-start gap-1.5 py-2 font-serif text-[clamp(1.3rem,1.1rem+0.6vw,1.65rem)] transition-colors duration-300 ${
              isActive ? 'text-chocolate' : 'text-muted/80 hover:text-chocolate'
            }`}
          >
            {category}
            {counts[category] !== undefined && (
              <sup className="mt-1.5 font-sans text-[0.65rem] font-semibold tracking-[0.1em] text-bronze-deep">
                {String(counts[category]).padStart(2, '0')}
              </sup>
            )}
            <span
              aria-hidden="true"
              className={`absolute inset-x-0 bottom-0 h-px origin-left bg-bronze transition-transform duration-500 ease-elegant ${
                isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-50'
              }`}
            />
          </button>
        )
      })}
    </div>
  )
}
