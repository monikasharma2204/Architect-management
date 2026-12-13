import Button from "../../components/Button.jsx";
import FeaturedProjectCard from "../../components/FeaturedProjectCard.jsx";
import Reveal from "../../components/Reveal.jsx";
import SectionTitle from "../../components/SectionTitle.jsx";
import { featuredProjects, projects } from "../../data/projects.js";

const FEATURED_COUNT = 3;

export default function WorkSection() {
  const [leadProject, ...otherProjects] = featuredProjects.slice(
    0,
    FEATURED_COUNT,
  );
  const numberOf = (project) => projects.indexOf(project) + 1;

  return (
    <section aria-labelledby="work-title" className="section-y bg-white">
      <div className="container-site">
        <SectionTitle
          id="work-title"
          eyebrow="Featured Projects"
          title="Our Work"
          className="mb-12 max-w-none"
          intro="Explore our portfolio of construction, interior execution and project management projects. Each project represents our commitment to quality, thoughtful execution and attention to detail."
        />

        {/* One large project on the left, two stacked on the right from lg up. */}
        <div className="grid gap-x-[clamp(1.5rem,0.5rem+3vw,3rem)] gap-y-12 lg:grid-cols-12">
          <Reveal className="lg:col-span-7">
            <FeaturedProjectCard
              project={leadProject}
              number={numberOf(leadProject)}
              size="large"
            />
          </Reveal>
          <div className="grid gap-12 lg:col-span-5">
            {otherProjects.map((project, index) => (
              <Reveal key={project.id} delay={(index + 1) * 120}>
                <FeaturedProjectCard
                  project={project}
                  number={numberOf(project)}
                />
              </Reveal>
            ))}
          </div>
        </div>

        <div className="mt-14 flex justify-center">
          <Button to="/work">View All Our Works</Button>
        </div>
      </div>
    </section>
  );
}
