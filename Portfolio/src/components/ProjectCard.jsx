import { Link } from 'react-router-dom'
import { padNumber } from '../utils/format.js'

export default function ProjectCard({ project, number }) {
  return (
    <article className="h-full">
      <Link
        to={`/work/${project.id}`}
        className="group flex h-full flex-col bg-white no-underline transition-shadow duration-300 ease-elegant hover:shadow-soft"
      >
        <div className="relative aspect-4/3 overflow-hidden bg-cream">
          <img
            src={project.images[0]}
            alt={`${project.name}, ${project.type}`}
            loading="lazy"
            decoding="async"
            className="size-full object-cover transition-transform duration-900 ease-elegant group-hover:scale-[1.04]"
          />
          {number !== undefined && (
            <span aria-hidden="true" className="absolute top-4 left-4 bg-ivory/90 px-2.5 py-0.5 font-serif text-lg text-chocolate">
              {padNumber(number)}
            </span>
          )}
        </div>

        <div className="grid flex-1 content-start gap-2 px-6 pt-6 pb-8">
          <p className="eyebrow">{project.category}</p>
          <h3 className="text-subtitle">{project.name}</h3>
          <p className="font-serif text-lg italic text-muted">“{project.tagline}”</p>
          <p className="text-sm text-muted">
            {project.location} · {project.year}
          </p>
          <span
            aria-hidden="true"
            className="mt-3 justify-self-start border-b border-bronze pb-0.5 text-xs font-semibold uppercase tracking-[0.18em] text-chocolate transition-colors duration-300 group-hover:text-bronze-deep"
          >
            View project
          </span>
        </div>
      </Link>
    </article>
  )
}
