import PageHeader from '../components/PageHeader.jsx'
import StorySection from '../sections/about/StorySection.jsx'
import ServicesSection from '../sections/about/ServicesSection.jsx'
import QuoteSection from '../sections/shared/QuoteSection.jsx'
import CallToActionSection from '../sections/shared/CallToActionSection.jsx'
import { company } from '../data/company.js'
import { usePageTitle } from '../utils/usePageTitle.js'

export default function AboutPage() {
  usePageTitle('About Us')

  return (
    <>
      <PageHeader eyebrow={`Since ${company.foundedYear}`} title="About Us" intro={company.summary} />
      <StorySection />
      <ServicesSection />
      <QuoteSection />
      <CallToActionSection
        title="See what we have built"
        text="Homes, restaurants and showrooms across Jaipur."
        buttonLabel="View Our Work"
        buttonTo="/work"
      />
    </>
  )
}
