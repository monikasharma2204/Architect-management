import { Link } from 'react-router-dom'
import ArrowIcon from './ArrowIcon.jsx'
import { padNumber } from '../utils/format.js'

/**
 * Editorial project entry: a large photo with no card frame, details set below it.
 * `imageClassName` sets the photo's shape (aspect ratio), so the grid can vary sizes.
 */
export default function ProjectCard({ project, number, imageClassName = 'aspect-4/3' }) {
  const details = [project.category, project.location, project.year].filter(Boolean)

  return (
    <article>
      <Link to={`/work/${project.id}`} aria-label={`${project.name}: view project`} className="group block no-underline">
        <div className={`relative overflow-hidden bg-cream ${imageClassName}`}>
          <img
            src={project.images[0]}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 size-full object-cover transition-transform duration-1200 ease-elegant group-hover:scale-[1.05] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
          {/* Soft chocolate wash and a label that rises in on hover */}
          <span aria-hidden="true" className="absolute inset-0 bg-chocolate/0 transition-colors duration-700 ease-elegant group-hover:bg-chocolate/30" />
          <span
            aria-hidden="true"
            className="absolute bottom-6 left-6 flex translate-y-3 items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-ivory opacity-0 transition-[opacity,translate] duration-500 ease-elegant group-hover:translate-y-0 group-hover:opacity-100"
          >
            View Project <ArrowIcon />
          </span>
        </div>

        <div className="mt-6 flex items-start justify-between gap-6 border-t border-line-strong pt-5">
          <div className="grid gap-2">
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-bronze-deep">
              {details.map((detail, index) => (
                <span key={detail} className="whitespace-nowrap">
                  {index > 0 && <span className="px-2 text-bronze/60">·</span>}
                  {detail}
                </span>
              ))}
            </p>
            <h3 className="font-serif text-[clamp(1.6rem,1.3rem+1vw,2.2rem)] leading-[1.1] text-chocolate transition-colors duration-300 group-hover:text-bronze-deep">
              {project.name}
            </h3>
            {project.tagline && <p className="font-serif text-lg italic text-muted">{project.tagline}</p>}
            <span className="mt-2 inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-chocolate">
              <span className="relative pb-1">
                View Project
                <span className="absolute inset-x-0 bottom-0 h-px origin-left scale-x-40 bg-bronze transition-transform duration-500 ease-elegant group-hover:scale-x-100" />
              </span>
              <ArrowIcon className="text-bronze transition-transform duration-500 ease-elegant group-hover:translate-x-1.5" />
            </span>
          </div>
          {number !== undefined && (
            <span aria-hidden="true" className="font-serif text-2xl leading-none text-bronze/70">
              {padNumber(number)}
            </span>
          )}
        </div>
      </Link>
    </article>
  )
}
