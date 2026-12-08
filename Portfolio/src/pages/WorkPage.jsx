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
          <ProjectFilter categories={categories} active={activeCategory} onSelect={selectCategory} />
          <p className="sr-only" role="status">
            {visibleProjects.length} projects shown
          </p>
          <ProjectGrid key={activeCategory} projects={visibleProjects} />
        </div>
      </section>
    </>
  )
}
