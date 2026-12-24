import LanguageToggle from '../../i18n/LanguageToggle'
import { useLanguage } from '../../i18n/languageContext'

/** Frame of the sign-in pages: a project photo beside the form on wide screens, a slim band above it on phones. */
export default function LoginShell({ portal, children }) {
  const { t, lang } = useLanguage()
  return (
    <div lang={lang} className="grid min-h-dvh bg-ivory lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="relative h-36 overflow-hidden bg-chocolate sm:h-44 lg:sticky lg:top-0 lg:h-dvh">
        <img src={portal.image} alt="" className="absolute inset-0 size-full object-cover opacity-70" />
        <div className="absolute inset-0 bg-chocolate/50" />
        <div className="relative flex h-full flex-col justify-end p-5 sm:p-8 lg:p-12">
          <p className="font-serif text-3xl font-semibold leading-tight text-white lg:text-5xl">Aditya Constructions</p>
          <p className="mt-1 max-w-sm text-sm text-cream sm:text-base lg:mt-3 lg:text-lg">{t(`portal.intro.${portal.key}`)}</p>
        </div>
      </div>
      <div className="flex flex-col px-5 py-6 sm:px-10 lg:px-14">
        <LanguageToggle className="self-end" />
        <main className="mx-auto w-full max-w-md py-6 lg:my-auto">{children}</main>
      </div>
    </div>
  )
}
