import { useEffect, useState } from 'react'
import { INPUT } from '../form/formUtils'
import { cn } from '../../utils/cn'
import Icon from '../icons/Icon'

/** Search box that reports its value after the user stops typing. */
export default function SearchInput({ value, onChange, placeholder = 'Search', className }) {
  const [text, setText] = useState(value ?? '')

  useEffect(() => {
    const timer = setTimeout(() => {
      if (text !== (value ?? '')) onChange(text)
    }, 300)
    return () => clearTimeout(timer)
  }, [text, value, onChange])

  return (
    <label className={cn('relative block', className)}>
      <span className="sr-only">{placeholder}</span>
      <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} className={cn(INPUT, 'pl-9')} />
    </label>
  )
}
