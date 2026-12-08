import Reveal from '../../components/Reveal.jsx'
import { founderQuote } from '../../data/company.js'

export default function QuoteSection() {
  return (
    <section aria-label="A word from our founder" className="section-y bg-cream">
      <Reveal as="figure" className="container-site grid justify-items-center gap-6 text-center">
        <blockquote className="max-w-3xl font-serif text-subtitle leading-snug text-chocolate italic">
          <p>“{founderQuote.text}”</p>
        </blockquote>
        <figcaption className="eyebrow">
          <span aria-hidden="true" className="mx-auto mb-4 block h-px w-10 bg-bronze" />
          {founderQuote.author}
        </figcaption>
      </Reveal>
    </section>
  )
}
