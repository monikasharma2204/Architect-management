import Button from '../../components/Button.jsx'
import SectionTitle from '../../components/SectionTitle.jsx'
import TeamGrid from '../../components/TeamGrid.jsx'
import { teamMembers } from '../../data/team.js'

export default function TeamSection() {
  return (
    <section aria-labelledby="team-title" className="section-y bg-[#f6f0e7]">
      <div className="container-site">
        <SectionTitle
          id="team-title"
          eyebrow="The People"
          title="Our Team"
          intro="The people who plan, build and finish every project."
          align="center"
          className="mb-16"
        />
        <TeamGrid members={teamMembers} />
        <div className="mt-16 flex justify-center">
          <Button to="/team" variant="outline">
            Meet the Team
          </Button>
        </div>
      </div>
    </section>
  )
}
