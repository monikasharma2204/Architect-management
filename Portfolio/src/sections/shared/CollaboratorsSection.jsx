import SectionTitle from '../../components/SectionTitle.jsx'
import { collaborators } from '../../data/team.js'

/** Cream band listing the architects we build with: six in a row on wide screens. */
export default function CollaboratorsSection() {
  return (
    <section aria-labelledby="collaborators-title" className="section-y bg-cream">
      <div className="container-site">
        <SectionTitle id="collaborators-title" eyebrow="We work with" title="Collaborators" />
        <ul className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 md:grid-cols-3 xl:flex xl:gap-3">
          {collaborators.map((person) => (
            <li
              key={person.name}
              className="grid content-start gap-2 xl:flex-auto xl:whitespace-nowrap border-t-2 border-bronze bg-white px-5 py-6 xl:px-4 2xl:px-5 shadow-soft transition-transform duration-300 ease-elegant hover:-translate-y-1"
            >
              <h3 className="font-serif text-[1.35rem] leading-tight xl:text-[1.25rem] 2xl:text-[1.4rem] text-chocolate">{person.name}</h3>
              <p className="eyebrow text-bronze-deep">{person.practice}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
