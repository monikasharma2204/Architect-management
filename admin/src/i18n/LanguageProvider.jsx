import { useMemo } from 'react'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { LanguageContext } from './languageContext'
import { STRINGS } from './strings'

/**
 * English / Hindi for the sign-in pages, the role dashboards and attendance. Remembered on the device.
 * A text missing in Hindi falls back to English.
 */
export default function LanguageProvider({ children }) {
  const [stored, setLang] = useLocalStorage('app.language', 'en')
  const lang = stored === 'hi' ? 'hi' : 'en'
  const value = useMemo(
    () => ({
      lang,
      setLang,
      locale: lang === 'hi' ? 'hi-IN' : 'en-IN',
      t: (key, values = {}) => (STRINGS[lang][key] ?? STRINGS.en[key] ?? key).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? ''),
    }),
    [lang, setLang],
  )
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}
