import PageHeader from '../components/PageHeader.jsx'
import SectionTitle from '../components/SectionTitle.jsx'
import TeamGrid from '../components/TeamGrid.jsx'
import CallToActionSection from '../sections/shared/CallToActionSection.jsx'
import { collaborators, teamMembers } from '../data/team.js'
import { usePageTitle } from '../utils/usePageTitle.js'

export default function TeamPage() {
  usePageTitle('Our Team')

  return (
    <>
      <PageHeader
        eyebrow="The People"
        title="Our Team"
        intro="The people behind Aditya Constructions, and the designers we build with."
      />

      <section aria-label="Team members" className="section-y">
        <div className="container-site">
          <TeamGrid members={teamMembers} />
        </div>
      </section>

      <section aria-labelledby="collaborators-title" className="section-y bg-cream">
        <div className="container-site">
          <SectionTitle id="collaborators-title" eyebrow="We work with" title="Collaborators" />
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-6">
            {collaborators.map((person) => (
              <li key={person.name} className="grid gap-2 border-t-2 border-bronze bg-white p-6">
                <h3 className="text-subtitle">{person.name}</h3>
                <p className="eyebrow">{person.practice}</p>
                <p className="text-muted">{person.role}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <CallToActionSection
        title="Start a project with us"
        text="Tell us about your home, restaurant or showroom."
        buttonLabel="Contact Us"
        buttonTo="/contact"
      />
    </>
  )
}
