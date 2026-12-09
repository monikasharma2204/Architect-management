import { Link, useParams } from 'react-router-dom'
import ProjectGallery from '../components/ProjectGallery.jsx'
import ProjectFacts from '../components/ProjectFacts.jsx'
import NotFoundPage from './NotFoundPage.jsx'
import { findProject, getAdjacentProjects } from '../data/projects.js'
import { usePageTitle } from '../utils/usePageTitle.js'

const pagerNameClasses = 'font-serif text-subtitle text-chocolate transition-colors duration-300 group-hover:text-bronze-deep'

export default function ProjectDetailsPage() {
  const { projectId } = useParams()
  const project = findProject(projectId)
  usePageTitle(project?.name ?? 'Page not found')

  if (!project) return <NotFoundPage />

  const { previous, next } = getAdjacentProjects(project.id)

  return (
    <article className="section-y pt-[clamp(2rem,1rem+3vw,3.5rem)]">
      <div className="container-site">
        <Link
          to="/work"
          className="mb-8 inline-block text-xs font-semibold uppercase tracking-[0.16em] text-bronze-deep no-underline hover:text-chocolate"
        >
          ← All projects
        </Link>

        <header className="mb-8 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow">{project.category}</p>
            <h1 className="mt-3 mb-2 text-display">{project.name}</h1>
            <p className="text-muted">{project.type}</p>
          </div>
          {project.tagline && (
            <p className="max-w-[24ch] font-serif text-subtitle text-chocolate italic md:text-right">“{project.tagline}”</p>
          )}
        </header>

        <ProjectGallery key={project.id} images={project.images} title={project.name} />
        <ProjectFacts project={project} />

        <nav aria-label="More projects" className="mt-16 grid gap-6 border-t border-line-strong pt-8 sm:grid-cols-2">
          <Link to={`/work/${previous.id}`} className="group grid gap-2 no-underline">
            <span className="eyebrow">Previous</span>
            <span className={pagerNameClasses}>← {previous.name}</span>
          </Link>
          <Link to={`/work/${next.id}`} className="group grid gap-2 no-underline sm:text-right">
            <span className="eyebrow">Next</span>
            <span className={pagerNameClasses}>{next.name} →</span>
          </Link>
        </nav>
      </div>
    </article>
  )
}
