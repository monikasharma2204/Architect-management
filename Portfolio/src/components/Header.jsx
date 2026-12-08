import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import BrandName from './BrandName.jsx'
import Navbar from './Navbar.jsx'

const SCROLL_THRESHOLD = 40

export default function Header() {
  const { pathname } = useLocation()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)

  useEffect(() => {
    const updateScrolled = () => setIsScrolled(window.scrollY > SCROLL_THRESHOLD)
    updateScrolled()
    window.addEventListener('scroll', updateScrolled, { passive: true })
    return () => window.removeEventListener('scroll', updateScrolled)
  }, [])

  // While the menu is open: lock page scroll and close on Escape.
  useEffect(() => {
    if (!isMenuOpen) return undefined
    const closeOnEscape = (event) => event.key === 'Escape' && setIsMenuOpen(false)
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [isMenuOpen])

  // Over the home hero the header is transparent until the page scrolls.
  const isTransparent = pathname === '/' && !isScrolled && !isMenuOpen
  const theme = isTransparent
    ? 'border-white/20 bg-transparent text-white'
    : 'border-line bg-ivory/95 text-chocolate'

  return (
    <header className={`sticky top-0 z-50 h-19 border-b transition-colors duration-300 ease-elegant ${theme}`}>
      <div className="container-site flex h-full items-center justify-between gap-6">
        <Link to="/" className="relative z-10 text-2xl no-underline" aria-label="Aditya Constructions, home">
          <BrandName accentClassName={isTransparent ? 'text-cream' : 'text-bronze'} />
        </Link>

        <button
          type="button"
          className="relative z-10 size-11 cursor-pointer lg:hidden"
          aria-expanded={isMenuOpen}
          aria-controls="main-navigation"
          onClick={() => setIsMenuOpen((open) => !open)}
        >
          <span className="sr-only">{isMenuOpen ? 'Close menu' : 'Open menu'}</span>
          <span
            aria-hidden="true"
            className={`absolute inset-x-2.5 top-[17px] h-[1.5px] bg-current transition-transform duration-300 ${isMenuOpen ? 'translate-y-[4.5px] rotate-45' : ''}`}
          />
          <span
            aria-hidden="true"
            className={`absolute inset-x-2.5 top-[26px] h-[1.5px] bg-current transition-transform duration-300 ${isMenuOpen ? '-translate-y-[4.5px] -rotate-45' : ''}`}
          />
        </button>

        <Navbar id="main-navigation" isOpen={isMenuOpen} onNavigate={() => setIsMenuOpen(false)} />
      </div>
    </header>
  )
}
