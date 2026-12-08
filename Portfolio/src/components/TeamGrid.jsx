import Reveal from './Reveal.jsx'
import TeamCard from './TeamCard.jsx'

export default function TeamGrid({ members }) {
  return (
    <ul className="grid grid-cols-2 gap-x-[clamp(1rem,0.5rem+2vw,2rem)] gap-y-10 lg:grid-cols-4">
      {members.map((member, index) => (
        <Reveal as="li" key={member.id} delay={index * 90}>
          <TeamCard member={member} />
        </Reveal>
      ))}
    </ul>
  )
}
