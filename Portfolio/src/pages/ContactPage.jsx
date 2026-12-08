import Button from '../components/Button.jsx'
import ContactDetails from '../components/ContactDetails.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { company } from '../data/company.js'
import { emailHref, mapHref, phoneHref } from '../utils/format.js'
import { usePageTitle } from '../utils/usePageTitle.js'

export default function ContactPage() {
  usePageTitle('Contact')

  return (
    <>
      <PageHeader
        eyebrow="Contact"
        title="Get in touch with us"
        intro="Call or write to us about your home, restaurant or showroom project. We are based in Jagatpura, Jaipur."
      />
      <section aria-label="Contact details" className="section-y">
        <div className="container-site">
          <ContactDetails />
          <div className="mt-12 flex flex-wrap gap-3">
            <Button href={phoneHref(company.phones[0])}>Call Us</Button>
            <Button href={emailHref(company.email)} variant="outline">
              Send an E-mail
            </Button>
            <Button href={mapHref(company.address)} variant="outline" target="_blank" rel="noreferrer">
              Open in Google Maps
            </Button>
          </div>
        </div>
      </section>
    </>
  )
}
