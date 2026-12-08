export default function ProjectFilter({ categories, active, onSelect }) {
  return (
    <div className="mb-12 flex flex-wrap gap-2" role="group" aria-label="Filter projects by category">
      {categories.map((category) => {
        const isActive = category === active
        return (
          <button
            key={category}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelect(category)}
            className={`min-h-10.5 cursor-pointer rounded-full border px-5 py-2 text-xs font-semibold uppercase tracking-[0.14em] transition-colors duration-300 ${
              isActive
                ? 'border-chocolate bg-chocolate text-ivory'
                : 'border-line-strong bg-transparent text-chocolate hover:border-chocolate'
            }`}
          >
            {category}
          </button>
        )
      })}
    </div>
  )
}
