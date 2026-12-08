import { useState } from 'react'
import Button from '../components/Button.jsx'
import ContactDetails from '../components/ContactDetails.jsx'
import FormField from '../components/FormField.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { company } from '../data/company.js'
import { projectTypes } from '../data/enquiry.js'
import { emailHref, phoneHref } from '../utils/format.js'
import { usePageTitle } from '../utils/usePageTitle.js'
import { validateEnquiry } from '../utils/validation.js'

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  location: '',
  projectType: '',
  area: '',
  timeline: '',
  brief: '',
  consent: false,
}

const linkClasses = 'text-bronze-deep underline decoration-1 underline-offset-4 hover:text-chocolate'

/**
 * "Start a project" enquiry form, reached from "Connect with us" on the Contact page.
 * Frontend only: the form is checked in the browser and nothing is sent.
 */
export default function EnquiryPage() {
  usePageTitle('Start a project')
  const [values, setValues] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [submitted, setSubmitted] = useState(false)

  const updateField = (event) => {
    const { name, type, value, checked } = event.target
    setValues((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
    if (errors[name]) setErrors((current) => ({ ...current, [name]: undefined }))
    setSubmitted(false)
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    const nextErrors = validateEnquiry(values)
    setErrors(nextErrors)
    const isValid = Object.keys(nextErrors).length === 0
    setSubmitted(isValid)
    if (!isValid) {
      // Move focus to the first field that needs attention.
      const first = event.currentTarget.querySelector('[aria-invalid="true"]')
      first?.focus()
    }
  }

  const field = (name) => ({ name, value: values[name], onChange: updateField, error: errors[name] })

  return (
    <>
      <PageHeader
        eyebrow="Connect with us"
        title="Start a project"
        intro="Tell us about your site, brief and timeline. We build homes, restaurants, offices, factories and showrooms in and around Jaipur."
      />

      <section aria-label="Contact details" className="pt-[clamp(3rem,2rem+3vw,5rem)]">
        <div className="container-site">
          <ContactDetails />
        </div>
      </section>

      <section aria-labelledby="enquiry-title" className="section-y">
        <div className="container-site grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-20">
          <div className="grid content-start gap-5 lg:sticky lg:top-28 lg:self-start">
            <p className="eyebrow">Enquiry</p>
            <h2 id="enquiry-title" className="text-title">
              Tell us about your project
              <span aria-hidden="true" className="mt-6 block h-px w-14 bg-bronze" />
            </h2>
            <p className="text-muted">
              Share a few details and we will get back to you. Fields marked{' '}
              <span className="text-bronze">*</span> are required.
            </p>
            <p className="text-muted">
              Prefer to call? Ring us on{' '}
              <a href={phoneHref(company.phones[0])} className={linkClasses}>
                {company.phones[0]}
              </a>
              .
            </p>
          </div>

          <form noValidate onSubmit={handleSubmit} className="grid gap-6 border border-line bg-white p-[clamp(1.25rem,0.5rem+3vw,3rem)] shadow-soft md:grid-cols-2">
            <FormField label="Name" required autoComplete="name" placeholder="Your full name" {...field('name')} />
            <FormField label="Email" type="email" autoComplete="email" placeholder="name@example.com" {...field('email')} />
            <FormField label="Phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+91 98280 00000" {...field('phone')} />
            <FormField label="Project location" required placeholder="e.g. Jagatpura, Jaipur" {...field('location')} />
            <FormField as="select" label="Project type" required {...field('projectType')}>
              <option value="">Select project type</option>
              {projectTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </FormField>
            <FormField label="Approximate area (m²)" type="number" inputMode="numeric" min="0" placeholder="e.g. 250" {...field('area')} />
            <FormField label="Desired timeline" placeholder="e.g. construction start in 2027" className="md:col-span-2" {...field('timeline')} />
            <FormField
              as="textarea"
              label="Brief and site"
              required
              rows={6}
              placeholder="A short description of the brief and the site"
              className="md:col-span-2"
              {...field('brief')}
            />

            <div className="grid gap-2 md:col-span-2">
              <label className="flex cursor-pointer items-start gap-3 text-sm text-charcoal">
                <input
                  type="checkbox"
                  name="consent"
                  checked={values.consent}
                  onChange={updateField}
                  aria-invalid={Boolean(errors.consent)}
                  aria-describedby={errors.consent ? 'consent-message' : undefined}
                  className="mt-0.5 size-5 shrink-0 cursor-pointer accent-bronze"
                />
                <span>
                  I agree that {company.name} may use the details above to reply to my enquiry.
                  <span aria-hidden="true" className="text-bronze">
                    {' '}*
                  </span>
                </span>
              </label>
              {errors.consent && (
                <p id="consent-message" className="text-sm text-[#9b3b2a]">
                  {errors.consent}
                </p>
              )}
            </div>

            <div className="grid gap-4 md:col-span-2">
              <Button type="submit" className="justify-self-start">
                Send enquiry
              </Button>
              <p role="status" className="min-h-6 text-sm text-muted">
                {submitted && 'Thank you. Your details look complete. Online sending is not connected yet, so please also call or e-mail us.'}
              </p>
            </div>
          </form>
        </div>

        <div className="container-site mt-12 border-t border-line pt-8 text-muted">
          <p>
            Prefer email? Write to{' '}
            {company.emails.map((email, index) => (
              <span key={email}>
                {index > 0 && ' or '}
                <a href={emailHref(email)} className={linkClasses}>
                  {email}
                </a>
              </span>
            ))}
            .
          </p>
        </div>
      </section>
    </>
  )
}
