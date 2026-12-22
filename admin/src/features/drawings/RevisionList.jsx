import { useState } from 'react'
import AsyncContent from '../../components/ui/AsyncContent'
import { useToast } from '../../components/ui/toastContext'
import { DecisionDialog } from './ReviewDialogs'
import RevisionCard from './RevisionCard'
import { DONE_TEXT } from './reviewText'

/** The review queue or My uploads: cards with decisions. `state` is a useAsync result. */
export default function RevisionList({ state, empty, showReviewer, onChanged }) {
  const { notify } = useToast()
  const [deciding, setDeciding] = useState(null) // { mode, item }
  return (
    <>
      <AsyncContent state={state} empty={empty}>
        {(rows) => (
          <ul className="space-y-3">
            {rows.map((item) => (
              <RevisionCard key={item.id} item={item} showReviewer={showReviewer} onDecide={(mode, row) => setDeciding({ mode, item: row })} />
            ))}
          </ul>
        )}
      </AsyncContent>
      <DecisionDialog
        mode={deciding?.mode}
        item={deciding?.item}
        onClose={() => setDeciding(null)}
        onDone={(result) => {
          setDeciding(null)
          if (result) notify(DONE_TEXT[result.status]?.(result) ?? 'Saved')
          onChanged()
        }}
      />
    </>
  )
}
