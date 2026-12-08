/** Title band at the top of every inner page. */
export default function PageHeader({ eyebrow, title, intro }) {
  return (
    <header className="border-b border-line bg-cream pt-[clamp(3.5rem,2rem+5vw,6.5rem)] pb-[clamp(2.5rem,1.5rem+3vw,4rem)]">
      <div className="container-site">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="mt-4 text-display">{title}</h1>
        {intro && <p className="mt-6 max-w-3xl text-lg text-muted">{intro}</p>}
      </div>
    </header>
  )
}
