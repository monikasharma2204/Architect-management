import { useCallback, useMemo, useRef, useState } from 'react'
import { cn } from '../../utils/cn'
import Icon from '../icons/Icon'
import { ToastContext } from './toastContext'

/** Short confirmation messages ("User approved") shown at the bottom of the screen. */
export default function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const nextId = useRef(0)

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), [])
  const notify = useCallback(
    (message, tone = 'success') => {
      const id = ++nextId.current
      setToasts((list) => [...list.slice(-2), { id, message, tone }])
      setTimeout(() => dismiss(id), 4000)
    },
    [dismiss],
  )
  const value = useMemo(() => ({ notify }), [notify])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={cn(
              'pointer-events-auto flex max-w-md items-center gap-3 rounded-xl px-4 py-3 text-sm shadow-card',
              toast.tone === 'error' ? 'bg-danger text-white' : 'bg-chocolate text-ivory',
            )}
          >
            <Icon name={toast.tone === 'error' ? 'alert' : 'check-circle'} size={18} />
            <span>{toast.message}</span>
            <button type="button" onClick={() => dismiss(toast.id)} className="ml-1 rounded p-1 opacity-70 hover:opacity-100" aria-label="Dismiss">
              <Icon name="close" size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
