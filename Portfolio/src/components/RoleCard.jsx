import { Link } from 'react-router-dom'
import { padNumber } from '../utils/format.js'

/** Clickable card on the Project Login page. */
export default function RoleCard({ role, number }) {
  return (
    <Link
      to={`/project-login/${role.id}`}
      className="group relative flex h-full min-h-64 flex-col border border-line bg-white p-7 no-underline transition-[border-color,box-shadow,transform] duration-300 ease-elegant hover:-translate-y-1 hover:border-bronze hover:shadow-soft"
    >
      <span className="font-serif text-lg text-bronze-deep">{padNumber(number)}</span>
      <h2 className="mt-auto pt-10 text-subtitle transition-colors duration-300 group-hover:text-bronze-deep">{role.label}</h2>
      <span aria-hidden="true" className="mt-4 block h-px w-8 bg-bronze transition-[width] duration-500 ease-elegant group-hover:w-14" />
      <p className="mt-4 text-sm text-muted">{role.description}</p>
      <span className="mt-6 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-chocolate">
        Sign in
        <span aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1">
          →
        </span>
      </span>
    </Link>
  )
}
