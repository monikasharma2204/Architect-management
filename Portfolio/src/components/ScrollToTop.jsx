import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

/** Start each new page at the top, as a normal website would. */
export default function ScrollToTop() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname])

  return null
}
