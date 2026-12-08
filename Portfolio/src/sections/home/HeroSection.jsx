import Button from '../../components/Button.jsx'
import BrandName from '../../components/BrandName.jsx'
import { company } from '../../data/company.js'
import { projects } from '../../data/projects.js'
import heroImage from '../../assets/images/hero/hero-home.jpeg'

export default function HeroSection() {
  const yearsOfWork = new Date().getFullYear() - company.foundedYear

  const highlights = [
    { value: `Since ${company.foundedYear}`, label: `${yearsOfWork} years of work` },
    { value: `${projects.length} projects`, label: 'in the showcase' },
    { value: company.city, label: 'and around' },
  ]

  return (
    // Pulled up under the transparent header so the photo fills the first screen.
    <section
      aria-labelledby="hero-title"
      className="relative -mt-19 flex min-h-[max(640px,100svh)] items-end overflow-hidden bg-chocolate pt-32 pb-[clamp(3rem,2rem+4vw,5.5rem)] text-white"
    >
      <img
        src={heroImage}
        alt="A modern timber and glass house at dusk, framed by a large tree"
        fetchPriority="high"
        className="absolute inset-0 size-full object-cover"
      />
      <div aria-hidden="true" className="absolute inset-0 bg-[#1c130c]/55" />

      <div className="container-site relative grid justify-items-start gap-6">
        <p className="eyebrow text-cream">{company.tagline}</p>
        <h1 id="hero-title" className="text-display text-white">
          <BrandName accentClassName="text-cream" />
        </h1>
        <p className="max-w-xl text-lg text-white/90">{company.summary}</p>

        <div className="mt-2 flex flex-wrap gap-3">
          <Button to="/work" variant="bronze">
            View Our Work
          </Button>
          <Button to="/contact" variant="light">
            Get in Touch
          </Button>
        </div>

        <ul
          aria-label="Company highlights"
          className="mt-8 flex flex-wrap gap-x-[clamp(2rem,1rem+4vw,4.5rem)] gap-y-6 border-t border-white/30 pt-6"
        >
          {highlights.map((item) => (
            <li key={item.value} className="grid gap-0.5 text-sm text-white/80">
              <strong className="font-serif text-subtitle font-medium text-white">{item.value}</strong>
              <span>{item.label}</span>
            </li>
          ))}
        </ul>
      </div>

      <p className="absolute right-[clamp(1.25rem,0.75rem+2.5vw,3rem)] bottom-3 text-[0.68rem] uppercase tracking-[0.12em] text-white/60">
        Illustrative image
      </p>
    </section>
  )
}
