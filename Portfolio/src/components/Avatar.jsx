import { initialsOf } from '../utils/format.js'

/** Round portrait photo, or an initials placeholder until a photo is added. */
export default function Avatar({ name, photo }) {
  if (photo) {
    return (
      <img
        src={photo}
        alt={`Portrait of ${name}`}
        loading="lazy"
        className="size-full rounded-full object-cover transition-transform duration-700 ease-elegant group-hover:scale-105"
      />
    )
  }

  return (
    <div
      role="img"
      aria-label={`${name}, photo coming soon`}
      className="grid size-full place-items-center rounded-full bg-[#e3d8c7] transition-colors duration-500 group-hover:bg-chocolate"
    >
      <span
        aria-hidden="true"
        className="font-serif text-[clamp(2rem,1.6rem+1.5vw,2.75rem)] tracking-[0.08em] text-chocolate/80 transition-colors duration-500 group-hover:text-cream"
      >
        {initialsOf(name)}
      </span>
    </div>
  )
}
