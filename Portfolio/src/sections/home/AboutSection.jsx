import Button from '../../components/Button.jsx'
import Reveal from '../../components/Reveal.jsx'
import SectionTitle from '../../components/SectionTitle.jsx'
import { aboutStory, company } from '../../data/company.js'
import { services } from '../../data/services.js'
import { padNumber } from '../../utils/format.js'
import aboutImage from '../../assets/images/about/about.jpg'

export default function AboutSection() {
  return (
    <section aria-labelledby="about-title" className="section-y">
      <div className="container-site grid items-center gap-[clamp(2rem,1rem+5vw,6rem)] md:grid-cols-2">
        <Reveal className="grid justify-items-start gap-8">
          <SectionTitle id="about-title" eyebrow={`Since ${company.foundedYear}`} title="About Us" className="" />
          <p className="font-serif text-2xl leading-normal text-chocolate">{aboutStory[0]}</p>
          <Button to="/about" variant="outline">
            More About Us
          </Button>
        </Reveal>

        <Reveal as="figure" delay={120}>
          <img
            src={aboutImage}
            alt="Living room with a slatted timber wall, Rajat Agarwal House"
            loading="lazy"
            className="aspect-3/2 w-full object-cover md:aspect-4/5"
          />
          <figcaption className="mt-3 text-sm text-muted">Rajat Agarwal House, NRI Colony</figcaption>
        </Reveal>
      </div>

      <div className="container-site">
        <ul aria-label="Our services" className="mt-16 grid border-t border-line-strong sm:grid-cols-2 lg:grid-cols-4">
          {services.map((service, index) => (
            <Reveal as="li" key={service.name} delay={index * 80} className="grid content-start gap-2 pt-6 pr-6">
              <span className="font-serif text-lg text-bronze-deep">{padNumber(index + 1)}</span>
              <span className="font-serif text-2xl leading-tight text-chocolate">{service.name}</span>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  )
}
