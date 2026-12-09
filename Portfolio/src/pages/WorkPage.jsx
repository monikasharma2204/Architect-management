import { useSearchParams } from 'react-router-dom'
import PageHeader from '../components/PageHeader.jsx'
import ProjectFilter from '../components/ProjectFilter.jsx'
import ProjectGrid from '../components/ProjectGrid.jsx'
import { PROJECT_CATEGORIES, projects } from '../data/projects.js'
import { usePageTitle } from '../utils/usePageTitle.js'

const ALL = 'All'

export default function WorkPage() {
  usePageTitle('Our Work')
  const [searchParams, setSearchParams] = useSearchParams()

  const requested = searchParams.get('category')
  const activeCategory = PROJECT_CATEGORIES.includes(requested) ? requested : ALL
  const visibleProjects =
    activeCategory === ALL ? projects : projects.filter((project) => project.category === activeCategory)

  // Only offer categories that have projects, so the filter grows with the portfolio.
  const categories = [ALL, ...PROJECT_CATEGORIES.filter((category) => projects.some((p) => p.category === category))]
  const counts = Object.fromEntries(
    categories.map((category) => [
      category,
      category === ALL ? projects.length : projects.filter((p) => p.category === category).length,
    ]),
  )

  const selectCategory = (category) =>
    setSearchParams(category === ALL ? {} : { category }, { replace: true })

  return (
    <>
      <PageHeader
        eyebrow="Portfolio"
        title="Our Work"
        intro="Homes, restaurants and showrooms built and fitted out by Aditya Constructions."
      />
      <section className="section-y" aria-label="All projects">
        <div className="container-site">
          <div className="mb-[clamp(3rem,2rem+3vw,5.5rem)] flex flex-wrap items-end justify-between gap-6 border-b border-line-strong pb-4">
            <ProjectFilter categories={categories} active={activeCategory} onSelect={selectCategory} counts={counts} />
            <p className="pb-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted" role="status">
              Showing {String(visibleProjects.length).padStart(2, '0')}{' '}
              {visibleProjects.length === 1 ? 'project' : 'projects'}
            </p>
          </div>
          <ProjectGrid key={activeCategory} projects={visibleProjects} />
        </div>
      </section>
    </>
  )
}
