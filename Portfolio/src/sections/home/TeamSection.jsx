import Button from '../../components/Button.jsx'
import SectionTitle from '../../components/SectionTitle.jsx'
import TeamGrid from '../../components/TeamGrid.jsx'
import { teamMembers } from '../../data/team.js'

export default function TeamSection() {
  return (
    <section aria-labelledby="team-title" className="section-y bg-cream">
      <div className="container-site">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionTitle
            id="team-title"
            eyebrow="The People"
            title="Our Team"
            intro="The people who plan, build and finish every project."
          />
          <Button to="/team" variant="outline" className="mb-12">
            Meet the Team
          </Button>
        </div>
        <TeamGrid members={teamMembers} />
      </div>
    </section>
  )
}
