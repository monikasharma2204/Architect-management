import { Link } from 'react-router-dom'
import { padNumber } from '../utils/format.js'

const IMAGE_RATIO = {
  large: 'aspect-4/3 lg:aspect-auto lg:flex-1',
  default: 'aspect-4/3',
}

/** Large image-led card for the home page's featured projects. */
export default function FeaturedProjectCard({ project, number, size = 'default' }) {
  return (
    <Link to={`/work/${project.id}`} className="group flex h-full flex-col no-underline">
      <div className={`relative overflow-hidden bg-ivory ${IMAGE_RATIO[size]}`}>
        <img
          src={project.images[0]}
          alt={`${project.name}, ${project.type}`}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 size-full object-cover transition-transform duration-1000 ease-elegant group-hover:scale-[1.05]"
        />
        <span aria-hidden="true" className="absolute inset-0 bg-chocolate/0 transition-colors duration-500 group-hover:bg-chocolate/15" />
        <span
          aria-hidden="true"
          className="absolute top-5 left-5 bg-ivory/90 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-chocolate"
        >
          {project.category}
        </span>
      </div>

      <div className="flex items-end justify-between gap-6 border-b border-line-strong pt-5 pb-5">
        <div className="grid gap-1.5">
          <p className="font-serif text-lg text-bronze-deep">{padNumber(number)}</p>
          <h3
            className={`transition-colors duration-300 group-hover:text-bronze-deep ${size === 'large' ? 'text-title' : 'text-subtitle'}`}
          >
            {project.name}
          </h3>
          <p className="text-sm text-muted">
            {project.location} · {project.year}
          </p>
        </div>
        <span
          aria-hidden="true"
          className="grid size-11 shrink-0 place-items-center rounded-full border border-chocolate/40 text-lg text-chocolate transition-all duration-300 ease-elegant group-hover:translate-x-1 group-hover:border-chocolate group-hover:bg-chocolate group-hover:text-ivory"
        >
          →
        </span>
      </div>
    </Link>
  )
}
