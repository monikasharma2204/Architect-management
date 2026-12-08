import Reveal from '../../components/Reveal.jsx'
import SectionTitle from '../../components/SectionTitle.jsx'
import { services } from '../../data/services.js'
import { padNumber } from '../../utils/format.js'

export default function ServicesSection() {
  return (
    <section aria-labelledby="services-title" className="section-y bg-cream">
      <div className="container-site">
        <SectionTitle id="services-title" eyebrow="What we do" title="Our Services" />
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {services.map((service, index) => (
            <Reveal as="li" key={service.name} delay={index * 80} className="bg-white">
              <div className="aspect-4/3 overflow-hidden">
                <img src={service.image} alt={service.imageAlt} loading="lazy" className="size-full object-cover" />
              </div>
              <div className="grid gap-2 p-6">
                <span className="font-serif text-bronze-deep">{padNumber(index + 1)}</span>
                <h3 className="text-2xl">{service.name}</h3>
                {service.note && <p className="text-muted">{service.note}</p>}
              </div>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  )
}
