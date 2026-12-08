import Button from '../components/Button.jsx'
import { usePageTitle } from '../utils/usePageTitle.js'

export default function NotFoundPage() {
  usePageTitle('Page not found')

  return (
    <section className="section-y">
      <div className="container-site grid min-h-[50vh] content-center justify-items-center gap-4 text-center">
        <p className="eyebrow">404</p>
        <h1 className="text-title">This page could not be found</h1>
        <p className="text-muted">The link may be old, or the page may have moved.</p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <Button to="/">Back to Home</Button>
          <Button to="/work" variant="outline">
            View Our Work
          </Button>
        </div>
      </div>
    </section>
  )
}
