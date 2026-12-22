import { Link } from 'react-router-dom'
import { company } from '../data/company.js'
import { mainNavigation } from '../data/navigation.js'
import { emailHref, phoneHref } from '../utils/format.js'
import BrandName from './BrandName.jsx'
import Button from './Button.jsx'

const linkClasses = 'no-underline transition-colors duration-300 hover:text-ivory'

export default function Footer() {
  const year = new Date().getFullYear()

  return (
    <footer className="bg-charcoal pt-16 text-sm text-cream/80">
      <div className="container-site grid gap-12 pb-12 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1.2fr]">
        <div className="sm:col-span-2 lg:col-span-1">
          <Link to="/" className="text-3xl text-ivory no-underline">
            <BrandName />
          </Link>
          <p className="mt-3 font-serif text-lg italic text-bronze">{company.tagline}</p>
          <p className="mt-4 max-w-[34ch]">{company.summary}</p>
        </div>

        <nav aria-label="Footer">
          <p className="eyebrow mb-4 text-bronze">Explore</p>
          <ul className="grid gap-2">
            {mainNavigation.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className={linkClasses}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <p className="eyebrow mb-4 text-bronze">Contact</p>
          <ul className="grid gap-2">
            <li>{company.address}</li>
            {company.emails.map((email) => (
              <li key={email}>
                <a href={emailHref(email)} className={linkClasses}>
                  {email}
                </a>
              </li>
            ))}
            {company.phones.map((phone) => (
              <li key={phone}>
                <a href={phoneHref(phone)} className={linkClasses}>
                  {phone}
                </a>
              </li>
            ))}
          </ul>
          <Button to="/contact/enquiry" variant="light" className="mt-6 min-h-11 px-5">
            Connect with us
          </Button>
        </div>
      </div>

      <div className="container-site flex flex-wrap justify-between gap-3 border-t border-cream/15 py-6 text-xs tracking-wider">
        <p>
          © {year} {company.name}. All rights reserved.
        </p>
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          <Link to="/privacy-policy" className={linkClasses}>
            Privacy Policy
          </Link>
          <span>
            {company.city} · Since {company.foundedYear}
          </span>
        </p>
      </div>
    </footer>
  )
}
