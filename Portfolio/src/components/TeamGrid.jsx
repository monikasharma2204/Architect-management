import Reveal from './Reveal.jsx'
import TeamCard from './TeamCard.jsx'

// Centered rows, so any number of members stays balanced:
// 5 in one row on desktop, 3 + 2 on tablet, 2 + 2 + 1 on phones.
const ITEM_WIDTH = 'w-[calc(50%-1rem)] md:w-[calc(33.333%-2rem)] lg:w-[calc(20%-2.4rem)]'

export default function TeamGrid({ members }) {
  return (
    <ul className="flex flex-wrap justify-center gap-x-8 gap-y-14 md:gap-x-12 lg:gap-x-12">
      {members.map((member, index) => (
        <Reveal as="li" key={member.id} delay={index * 90} className={ITEM_WIDTH}>
          <TeamCard member={member} />
        </Reveal>
      ))}
    </ul>
  )
}
