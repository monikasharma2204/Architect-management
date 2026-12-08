import Button from '../../components/Button.jsx'

/** Closing band that points visitors to a next page. */
export default function CallToActionSection({ title, text, buttonLabel, buttonTo }) {
  return (
    <section className="bg-chocolate py-[clamp(3.5rem,2.5rem+3vw,5rem)]">
      <div className="container-site flex flex-wrap items-center justify-between gap-6">
        <div>
          <h2 className="text-title text-ivory">{title}</h2>
          {text && <p className="mt-3 text-cream">{text}</p>}
        </div>
        <Button to={buttonTo} variant="bronze">
          {buttonLabel}
        </Button>
      </div>
    </section>
  )
}
