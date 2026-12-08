import { useState } from 'react'
import Button from './Button.jsx'

/** "Demo" button on the Project Login page. UI only for now: it opens no dashboard. */
export default function DemoAccess() {
  const [isRequested, setIsRequested] = useState(false)

  return (
    <div className="flex flex-col items-start justify-between gap-6 border border-line bg-cream px-7 py-8 sm:flex-row sm:items-center">
      <div>
        <p className="eyebrow">Just looking?</p>
        <p className="mt-2 font-serif text-subtitle text-chocolate">Explore the project portal with a demo.</p>
        <p role="status" className="mt-2 min-h-6 text-sm text-muted">
          {isRequested && 'The demo is being prepared and will be available soon.'}
        </p>
      </div>
      <Button onClick={() => setIsRequested(true)} className="shrink-0">
        Demo
      </Button>
    </div>
  )
}
