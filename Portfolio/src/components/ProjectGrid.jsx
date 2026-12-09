import ProjectCard from './ProjectCard.jsx'
import Reveal from './Reveal.jsx'
import { projects as allProjects } from '../data/projects.js'

// Repeating six-step editorial rhythm. Each step sets the item's place in the grid and its
// photo shape: phones show one column, tablets two, desktops a 12-column asymmetric layout.
const LAYOUT = [
  { item: 'md:col-span-2 lg:col-span-8', image: 'aspect-4/3 md:aspect-16/10 lg:aspect-4/3' },
  { item: 'lg:col-span-4 lg:mt-48', image: 'aspect-4/3 md:aspect-4/5' },
  { item: 'md:mt-24 lg:col-span-5 lg:mt-0', image: 'aspect-4/3 md:aspect-4/5 lg:aspect-square' },
  { item: 'md:col-span-2 lg:col-span-7 lg:mt-32', image: 'aspect-4/3 md:aspect-16/10 lg:aspect-3/2' },
  { item: 'lg:col-span-12', image: 'aspect-4/3 md:aspect-4/5 lg:aspect-21/9' },
  { item: 'md:mt-24 lg:col-span-6 lg:col-start-4 lg:mt-0', image: 'aspect-4/3 md:aspect-4/5 lg:aspect-4/3' },
]

// A step-2 item that ends the list would sit alone on the left, so centre it instead.
const LONE_LAST = { item: 'md:col-span-2 lg:col-span-8 lg:col-start-3', image: 'aspect-4/3 md:aspect-16/10' }

export default function ProjectGrid({ projects }) {
  return (
    <ul className="grid gap-x-[clamp(1.5rem,0.5rem+3vw,4rem)] gap-y-[clamp(3.5rem,2rem+4vw,7rem)] md:grid-cols-2 lg:grid-cols-12">
      {projects.map((project, index) => {
        const step = index % LAYOUT.length
        const isLoneLast = index === projects.length - 1 && step === 2
        const layout = isLoneLast ? LONE_LAST : LAYOUT[step]
        return (
          <Reveal as="li" key={project.id} delay={step % 2 ? 120 : 0} className={layout.item}>
            <ProjectCard project={project} number={allProjects.indexOf(project) + 1} imageClassName={layout.image} />
          </Reveal>
        )
      })}
    </ul>
  )
}
