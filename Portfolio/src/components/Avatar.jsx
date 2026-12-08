import { initialsOf } from '../utils/format.js'

/**
 * Round portrait photo, or an initials placeholder until a photo is added.
 * `focus` keeps that point of the photo centred; `zoom` enlarges it inside the circle, growing from `origin`.
 */
export default function Avatar({ name, photo, focus = '50% 50%', origin = focus, zoom = 1 }) {
  if (photo) {
    return (
      <img
        src={photo}
        alt={`Portrait of ${name}`}
        loading="lazy"
        style={{ objectPosition: focus, transformOrigin: origin, '--zoom': zoom }}
        className="size-full rounded-full object-cover scale-(--zoom) transition-[scale] duration-700 ease-elegant group-hover:scale-[calc(var(--zoom)*1.05)]"
      />
    )
  }

  return (
    <div
      role="img"
      aria-label={`${name}, photo coming soon`}
      className="grid size-full place-items-center rounded-full bg-[#e5d9c6] transition-colors duration-500 group-hover:bg-chocolate"
    >
      <span
        aria-hidden="true"
        className="font-serif text-[clamp(2.25rem,1.8rem+1.6vw,3.25rem)] tracking-[0.04em] text-chocolate/85 transition-colors duration-500 group-hover:text-cream"
      >
        {initialsOf(name)}
      </span>
    </div>
  )
}
