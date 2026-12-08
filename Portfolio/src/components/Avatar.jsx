import { initialsOf } from '../utils/format.js'

/** Portrait photo, or an elegant initials placeholder until a photo is added. */
export default function Avatar({ name, photo, className = '' }) {
  if (photo) {
    return (
      <img
        src={photo}
        alt={`Portrait of ${name}`}
        loading="lazy"
        className={`size-full object-cover transition-transform duration-700 ease-elegant group-hover:scale-[1.03] ${className}`}
      />
    )
  }

  return (
    <div
      role="img"
      aria-label={`${name}, photo coming soon`}
      className={`relative grid size-full place-items-center bg-[#e3d8c7] ${className}`}
    >
      <span aria-hidden="true" className="absolute inset-3 border border-bronze/40 transition-colors duration-500 group-hover:border-bronze" />
      <span aria-hidden="true" className="relative font-serif text-[clamp(2.5rem,1.8rem+2.5vw,4rem)] font-light tracking-[0.1em] text-chocolate/80">
        {initialsOf(name)}
      </span>
    </div>
  )
}
