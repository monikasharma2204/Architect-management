import { useEffect, useId, useRef, useState } from 'react'
import { locations } from '../data/company.js'
import { locationMapHref } from '../utils/format.js'
import Button from './Button.jsx'

/** "Open in Google Maps" button that lets the visitor pick Home or Office. */
export default function MapLinksMenu({ variant = 'outline' }) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef(null)
  const panelId = useId()

  useEffect(() => {
    if (!isOpen) return undefined
    const closeOnOutsideClick = (event) => {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false)
    }
    const closeOnEscape = (event) => event.key === 'Escape' && setIsOpen(false)
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [isOpen])

  return (
    <div ref={containerRef} className="relative">
      <Button variant={variant} aria-expanded={isOpen} aria-controls={panelId} onClick={() => setIsOpen((open) => !open)}>
        Open in Google Maps
        <svg aria-hidden="true" viewBox="0 0 12 12" className={`size-3 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}>
          <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </Button>

      <ul
        id={panelId}
        hidden={!isOpen}
        className="absolute bottom-full left-0 z-20 mb-2 w-72 border border-line bg-white text-left text-chocolate shadow-soft"
      >
        {locations.map((location) => (
          <li key={location.id} className="border-b border-line last:border-b-0">
            <a
              href={locationMapHref(location)}
              target="_blank"
              rel="noreferrer"
              onClick={() => setIsOpen(false)}
              className="group grid gap-1 px-5 py-4 no-underline transition-colors duration-300 hover:bg-ivory"
            >
              <span className="flex items-center justify-between font-serif text-xl group-hover:text-bronze-deep">
                {location.label}
                <span aria-hidden="true" className="text-base transition-transform duration-300 group-hover:translate-x-1">
                  ↗
                </span>
              </span>
              <span className="text-xs leading-snug text-muted">{location.address}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
