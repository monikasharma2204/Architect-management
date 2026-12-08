import PageHeader from '../components/PageHeader.jsx'
import TeamGrid from '../components/TeamGrid.jsx'
import CollaboratorsSection from '../sections/shared/CollaboratorsSection.jsx'
import CallToActionSection from '../sections/shared/CallToActionSection.jsx'
import { teamMembers } from '../data/team.js'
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

      <CollaboratorsSection />

      <CallToActionSection
        title="Start a project with us"
        text="Tell us about your home, restaurant or showroom."
        buttonLabel="Contact Us"
        buttonTo="/contact"
      />
    </>
  )
}
