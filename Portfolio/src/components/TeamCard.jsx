import Avatar from './Avatar.jsx'

/** Profile card: portrait (or placeholder), name and optional designation. */
export default function TeamCard({ member }) {
  return (
    <article className="group">
      <div className="aspect-4/5 overflow-hidden">
        <Avatar name={member.name} photo={member.photo} />
      </div>
      <div className="pt-5">
        <h3 className="text-2xl transition-colors duration-300 group-hover:text-bronze-deep">{member.name}</h3>
        <span
          aria-hidden="true"
          className="mt-3 block h-px w-8 bg-bronze transition-[width] duration-500 ease-elegant group-hover:w-16"
        />
        {member.role && <p className="mt-3 text-sm text-muted">{member.role}</p>}
      </div>
    </article>
  )
}
