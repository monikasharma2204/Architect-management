import Button from '../components/Button.jsx'
import ContactDetails from '../components/ContactDetails.jsx'
import MapLinksMenu from '../components/MapLinksMenu.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { company } from '../data/company.js'
import { emailAllHref, phoneHref } from '../utils/format.js'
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
            <Button href={emailAllHref(company.emails)} variant="outline">
              Send an E-mail
            </Button>
            <MapLinksMenu />
          </div>
        </div>
      </section>

      <section aria-labelledby="connect-title" className="bg-cream py-[clamp(3.5rem,2.5rem+4vw,6rem)]">
        <div className="container-site flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
          <div className="grid max-w-xl gap-3">
            <p className="eyebrow">Start a project</p>
            <h2 id="connect-title" className="text-title">
              Have a site in mind?
            </h2>
            <p className="text-muted">Send us a few details about your project and we will get back to you.</p>
          </div>
          <Button to="/contact/enquiry">
            Connect with us
          </Button>
        </div>
      </section>
    </>
  )
}
