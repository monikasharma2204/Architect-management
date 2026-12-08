import { company } from '../data/company.js'

/** Text wordmark. The final "s" is set larger, carried over from the previous brand. */
export default function BrandName({ accentClassName = 'text-bronze' }) {
  const { name } = company
  return (
    <span className="font-serif font-medium tracking-[0.01em]">
      {name.slice(0, -1)}
      <span className={`text-[1.28em] leading-none ${accentClassName}`}>{name.slice(-1)}</span>
    </span>
  )
}
