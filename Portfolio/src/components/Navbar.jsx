import { NavLink } from 'react-router-dom'
import { mainNavigation } from '../data/navigation.js'

export default function Navbar({ id, isOpen, onNavigate }) {
  // Below lg the list becomes a full-screen menu; from lg up it is an inline row.
  const panel = isOpen ? 'visible opacity-100' : 'invisible opacity-0'

  return (
    <nav
      id={id}
      aria-label="Main"
      className={`fixed inset-0 flex overflow-y-auto bg-ivory text-chocolate transition-[opacity,visibility] duration-300 lg:visible lg:static lg:overflow-visible lg:bg-transparent lg:text-current lg:opacity-100 ${panel}`}
    >
      <ul className="m-auto flex flex-col items-center gap-6 py-24 lg:m-0 lg:flex-row lg:py-0 lg:gap-7 xl:gap-10">
        {mainNavigation.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.to === '/'}
              onClick={onNavigate}
              className={({ isActive }) =>
                `group relative inline-block py-2 font-serif text-subtitle no-underline lg:font-sans lg:text-xs lg:font-medium lg:uppercase lg:tracking-[0.18em] ${isActive ? 'is-active' : ''}`
              }
            >
              {item.label}
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-bronze transition-transform duration-300 ease-elegant group-hover:scale-x-100 group-[.is-active]:scale-x-100"
              />
            </NavLink>
          </li>
        ))}
        <li className="mt-4 lg:mt-0">
          <NavLink
            to="/project-login"
            onClick={onNavigate}
            className={({ isActive }) =>
              `inline-flex min-h-11 items-center border px-5 font-sans text-xs font-semibold uppercase tracking-[0.18em] no-underline transition-colors duration-300 ${
                isActive
                  ? 'border-bronze bg-bronze text-white'
                  : 'border-current hover:border-bronze hover:bg-bronze hover:text-white'
              }`
            }
          >
            Project Login
          </NavLink>
        </li>
      </ul>
    </nav>
  )
}
