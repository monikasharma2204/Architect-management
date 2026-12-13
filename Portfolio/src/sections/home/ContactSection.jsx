import Button from "../../components/Button.jsx";
import ContactDetails from "../../components/ContactDetails.jsx";
import MapLinksMenu from "../../components/MapLinksMenu.jsx";
import Reveal from "../../components/Reveal.jsx";
import SectionTitle from "../../components/SectionTitle.jsx";
import { company } from "../../data/company.js";
import { emailAllHref, phoneHref } from "../../utils/format.js";

export default function ContactSection() {
  return (
    <section
      aria-labelledby="contact-title"
      className="section-y bg-chocolate text-cream"
    >
      <Reveal className="container-site">
        <SectionTitle
          id="contact-title"
          eyebrow="Contact"
          title="Get in touch with us"
          className="mb-12 max-w-none"
          intro="Have a project in mind? Whether it's a residential development, commercial space or industrial project, we'd be glad to hear from you.
Connect with Aditya Constructions and let's discuss how we can bring your vision to life."
          tone="light"
        />
        <ContactDetails tone="light" />
        <div className="mt-12 flex flex-wrap gap-3">
          <Button href={phoneHref(company.phones[0])} variant="bronze">
            Call Us
          </Button>
          <Button href={emailAllHref(company.emails)} variant="light">
            Send an E-mail
          </Button>
          <MapLinksMenu variant="light" />
          <Button to="/contact/enquiry" variant="light">
            Connect with us
          </Button>
        </div>
      </Reveal>
    </section>
  );
}
