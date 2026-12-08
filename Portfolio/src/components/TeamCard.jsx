import Avatar from './Avatar.jsx'

/** Centered profile: round portrait inside a bronze ring, name and optional designation. */
export default function TeamCard({ member }) {
  return (
    <article className="group flex flex-col items-center text-center">
      <div className="relative aspect-square w-full max-w-44">
        {/* Thin offset ring that tightens on hover */}
        <span
          aria-hidden="true"
          className="absolute -inset-2.5 rounded-full border border-bronze/45 transition-all duration-500 ease-elegant group-hover:-inset-1 group-hover:border-bronze"
        />
        <div className="size-full overflow-hidden rounded-full">
          <Avatar name={member.name} photo={member.photo} />
        </div>
      </div>

      <h3 className="mt-7 text-2xl transition-colors duration-300 group-hover:text-bronze-deep">{member.name}</h3>
      <span aria-hidden="true" className="mt-2.5 block h-px w-8 bg-bronze transition-[width] duration-500 ease-elegant group-hover:w-14" />
      {member.role && <p className="mt-2.5 text-sm text-muted">{member.role}</p>}
    </article>
  )
}
