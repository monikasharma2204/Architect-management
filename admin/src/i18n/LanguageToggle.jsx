import { cn } from '../utils/cn'
import { useLanguage } from './languageContext'

const LANGUAGES = [
  { key: 'en', label: 'English' },
  { key: 'hi', label: 'हिन्दी' },
]

export default function LanguageToggle({ className }) {
  const { lang, setLang } = useLanguage()
  return (
    <div role="group" aria-label="Language / भाषा" className={cn('inline-flex shrink-0 rounded-xl border border-line-strong bg-white p-1', className)}>
      {LANGUAGES.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          lang={key}
          aria-pressed={lang === key}
          onClick={() => setLang(key)}
          className={cn('min-h-10 rounded-lg px-3 text-sm font-medium transition-colors', lang === key ? 'bg-chocolate text-ivory' : 'text-chocolate hover:bg-cream/70')}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
