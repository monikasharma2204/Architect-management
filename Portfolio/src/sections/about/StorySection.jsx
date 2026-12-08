import Reveal from '../../components/Reveal.jsx'
import { aboutStory, milestones } from '../../data/company.js'
import aboutImage from '../../assets/images/about/about.jpg'

export default function StorySection() {
  return (
    <section aria-labelledby="story-title" className="section-y">
      <div className="container-site grid items-start gap-[clamp(2rem,1rem+5vw,6rem)] md:grid-cols-[1.15fr_1fr]">
        <Reveal className="grid gap-6">
          <h2 id="story-title" className="sr-only">
            Our story
          </h2>
          {aboutStory.map((paragraph, index) => (
            <p key={paragraph} className={index === 0 ? 'font-serif text-2xl leading-normal text-chocolate' : ''}>
              {paragraph}
            </p>
          ))}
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
        <ol aria-label="Milestones" className="mt-16 grid gap-8 md:grid-cols-3">
          {milestones.map((milestone, index) => (
            <Reveal as="li" key={milestone.year} delay={index * 90} className="border-t border-bronze pt-6">
              <span className="mb-2 block font-serif text-title leading-none text-chocolate">{milestone.year}</span>
              <p>{milestone.text}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  )
}
