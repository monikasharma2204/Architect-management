import Avatar from './Avatar.jsx'

/** Centered profile: round portrait in a thin outer ring, serif name, bronze designation and a short rule. */
export default function TeamCard({ member }) {
  return (
    <article className="group flex flex-col items-center text-center">
      <div className="relative aspect-square w-[82%] max-w-48 sm:w-full">
        {/* Thin outer ring with a gap, as on the mockup; turns bronze on hover */}
        <span
          aria-hidden="true"
          className="absolute -inset-2.5 rounded-full border border-[#d9ccb8] transition-colors duration-500 ease-elegant group-hover:border-bronze"
        />
        <div className="size-full overflow-hidden rounded-full">
          <Avatar name={member.name} photo={member.photo} focus={member.photoFocus} origin={member.photoOrigin} zoom={member.photoZoom} />
        </div>
      </div>

      <h3 className="mt-7 font-serif text-[1.45rem] sm:mt-8 sm:text-[1.75rem] font-semibold leading-tight text-chocolate transition-colors duration-300 group-hover:text-bronze-deep">
        {member.name}
      </h3>
      {member.role && (
        <p className="mt-3 whitespace-pre-line text-[0.68rem] font-semibold uppercase leading-relaxed tracking-[0.12em] sm:text-xs sm:tracking-[0.18em] text-bronze-deep">
          {member.role}
        </p>
      )}
      <span aria-hidden="true" className="mt-4 block h-px w-10 bg-bronze/70 transition-[width] duration-500 ease-elegant group-hover:w-16" />
    </article>
  )
}
