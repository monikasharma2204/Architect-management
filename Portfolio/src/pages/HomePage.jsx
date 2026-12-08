import HeroSection from '../sections/home/HeroSection.jsx'
import AboutSection from '../sections/home/AboutSection.jsx'
import WorkSection from '../sections/home/WorkSection.jsx'
import TeamSection from '../sections/home/TeamSection.jsx'
import ContactSection from '../sections/home/ContactSection.jsx'
import { usePageTitle } from '../utils/usePageTitle.js'

export default function HomePage() {
  usePageTitle()

  return (
    <>
      <HeroSection />
      <AboutSection />
      <WorkSection />
      <TeamSection />
      <ContactSection />
    </>
  )
}
