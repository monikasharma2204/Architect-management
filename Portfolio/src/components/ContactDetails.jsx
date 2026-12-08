import { company } from '../data/company.js'
import { emailHref, mapHref, phoneHref } from '../utils/format.js'

/** Address, e-mail and phone numbers. `tone="light"` for dark backgrounds. */
export default function ContactDetails({ tone = 'default' }) {
  const isLight = tone === 'light'
  const itemClasses = `grid content-start gap-2 border-t pt-6 ${isLight ? 'border-cream/25' : 'border-line-strong'}`
  const labelClasses = `eyebrow ${isLight ? 'text-bronze' : ''}`
  const valueClasses = `m-0 font-serif text-2xl leading-snug break-words ${isLight ? 'text-ivory' : 'text-chocolate'}`
  const linkClasses = 'underline decoration-transparent decoration-1 underline-offset-4 transition-colors duration-300 hover:decoration-current'

  return (
    <dl className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
      <div className={itemClasses}>
        <dt className={labelClasses}>Registered address</dt>
        <dd className={valueClasses}>
          <a href={mapHref(company.address)} target="_blank" rel="noreferrer" className={linkClasses}>
            {company.address}
          </a>
        </dd>
      </div>
      <div className={itemClasses}>
        <dt className={labelClasses}>E-mail</dt>
        <dd className={valueClasses}>
          <a href={emailHref(company.email)} className={linkClasses}>
            {company.email}
          </a>
        </dd>
      </div>
      <div className={itemClasses}>
        <dt className={labelClasses}>Phone</dt>
        {company.phones.map((phone) => (
          <dd key={phone} className={valueClasses}>
            <a href={phoneHref(phone)} className={linkClasses}>
              {phone}
            </a>
          </dd>
        ))}
      </div>
    </dl>
  )
}
