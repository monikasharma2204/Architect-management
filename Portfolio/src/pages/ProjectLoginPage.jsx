import DemoAccess from '../components/DemoAccess.jsx'
import PageHeader from '../components/PageHeader.jsx'
import Reveal from '../components/Reveal.jsx'
import RoleCard from '../components/RoleCard.jsx'
import { projectLoginRoles } from '../data/navigation.js'
import { usePageTitle } from '../utils/usePageTitle.js'

export default function ProjectLoginPage() {
  usePageTitle('Project Login')

  return (
    <>
      <PageHeader
        eyebrow="Project Login"
        title="Choose your role"
        intro="Select how you are involved in the project to continue to the right sign-in."
      />
      <section aria-label="Roles" className="section-y">
        <ul className="container-site grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {projectLoginRoles.map((role, index) => (
            <Reveal as="li" key={role.id} delay={index * 70}>
              <RoleCard role={role} number={index + 1} />
            </Reveal>
          ))}
        </ul>
        <div className="container-site mt-12">
          <DemoAccess />
        </div>
      </section>
    </>
  )
}
