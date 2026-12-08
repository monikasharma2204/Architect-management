import ProjectCard from './ProjectCard.jsx'
import Reveal from './Reveal.jsx'
import { projects as allProjects } from '../data/projects.js'

export default function ProjectGrid({ projects }) {
  return (
    <ul className="grid gap-[clamp(1.25rem,0.5rem+2vw,2.25rem)] sm:grid-cols-2 lg:grid-cols-3">
      {projects.map((project, index) => (
        <Reveal as="li" key={project.id} delay={(index % 3) * 90}>
          <ProjectCard project={project} number={allProjects.indexOf(project) + 1} />
        </Reveal>
      ))}
    </ul>
  )
}
