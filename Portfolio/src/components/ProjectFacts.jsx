export default function ProjectFacts({ project }) {
  const facts = [
    ['Location', project.location],
    ['Architect', project.architect],
    ['Scope of work', project.scope],
    ['Year', project.year],
  ].filter(([, value]) => value)

  return (
    <dl className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {facts.map(([label, value]) => (
        <div key={label} className="border-t border-bronze pt-4">
          <dt className="eyebrow">{label}</dt>
          <dd className="mt-2 font-serif text-2xl leading-snug text-chocolate">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
