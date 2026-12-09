import { useEffect, useRef, useState } from 'react'

const SWIPE_DISTANCE = 50

const arrowClasses =
  'absolute top-1/2 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-ivory/90 text-xl text-chocolate transition-colors duration-300 hover:bg-chocolate hover:text-ivory sm:size-12'
const countClasses = 'absolute right-4 bottom-4 bg-charcoal/75 px-3 py-0.5 text-xs tracking-[0.12em] text-white'

/**
 * Large photo with previous/next, thumbnails, arrow keys and swipe.
 * Clicking the photo opens it full screen in a native <dialog>.
 * Give it a `key` per project so it starts at the first photo.
 */
export default function ProjectGallery({ images, title }) {
  const [activeIndex, setActiveIndex] = useState(0)
  const dialogRef = useRef(null)
  const swipeStartX = useRef(null)
  const didSwipe = useRef(false)
  const count = images.length

  const showStep = (step) => setActiveIndex((index) => (index + step + count) % count)

  useEffect(() => {
    const handleArrowKeys = (event) => {
      if (event.key === 'ArrowRight') setActiveIndex((index) => (index + 1) % count)
      if (event.key === 'ArrowLeft') setActiveIndex((index) => (index - 1 + count) % count)
    }
    window.addEventListener('keydown', handleArrowKeys)
    return () => window.removeEventListener('keydown', handleArrowKeys)
  }, [count])

  if (!count) return null

  const altFor = (index) => `${title}, photo ${index + 1} of ${count}`

  const swipeHandlers = {
    onPointerDown: (event) => {
      swipeStartX.current = event.clientX
    },
    onPointerUp: (event) => {
      if (swipeStartX.current === null) return
      const distance = event.clientX - swipeStartX.current
      swipeStartX.current = null
      didSwipe.current = Math.abs(distance) > SWIPE_DISTANCE
      if (didSwipe.current) showStep(distance < 0 ? 1 : -1)
    },
    onPointerCancel: () => {
      swipeStartX.current = null
    },
  }

  // A swipe ends with a click on the photo; only a real click opens the viewer.
  const openLightbox = () => {
    if (didSwipe.current) {
      didSwipe.current = false
      return
    }
    dialogRef.current?.showModal()
  }

  const stepButtons = count > 1 && (
    <>
      <button type="button" className={`${arrowClasses} left-4`} onClick={() => showStep(-1)} aria-label="Previous photo">
        ←
      </button>
      <button type="button" className={`${arrowClasses} right-4`} onClick={() => showStep(1)} aria-label="Next photo">
        →
      </button>
    </>
  )

  return (
    <section className="grid gap-4" aria-roledescription="carousel" aria-label={`${title} photos`}>
      <div className="relative aspect-3/2 touch-pan-y bg-cream select-none" {...swipeHandlers}>
        <button type="button" className="grid size-full cursor-zoom-in place-items-center" onClick={openLightbox} aria-label="View photo full screen">
          {/* Shown at most at its own size, so small photos are not stretched and blurred */}
          <img src={images[activeIndex]} alt={altFor(activeIndex)} draggable="false" className="max-h-full max-w-full object-contain" />
        </button>
        {stepButtons}
        <p className={countClasses} aria-live="polite">
          {activeIndex + 1} / {count}
        </p>
      </div>

      {count > 1 && (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-3">
          {images.map((image, index) => {
            const isActive = index === activeIndex
            return (
              <li key={image}>
                <button
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  aria-label={`Show photo ${index + 1} of ${count}`}
                  aria-current={isActive ? 'true' : undefined}
                  className={`block aspect-4/3 w-full cursor-pointer bg-cream transition-opacity duration-300 ${
                    isActive ? 'opacity-100 outline outline-offset-2 outline-bronze' : 'opacity-60 hover:opacity-100'
                  }`}
                >
                  <img src={image} alt="" loading="lazy" className="size-full object-cover" />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <dialog
        ref={dialogRef}
        aria-label={`${title} photo viewer`}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-[#140e09]/95 px-4 py-12 backdrop:bg-[#140e09]/95 open:grid open:place-items-center"
      >
        <div className="relative grid size-full touch-pan-y place-items-center select-none" {...swipeHandlers}>
          <img src={images[activeIndex]} alt={altFor(activeIndex)} draggable="false" className="max-h-full max-w-full object-contain" />
          {stepButtons}
          <p className={countClasses}>
            {activeIndex + 1} / {count}
          </p>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close full screen view"
          className="absolute top-4 right-4 size-12 cursor-pointer rounded-full border border-white/40 text-2xl leading-none text-white transition-colors hover:bg-white hover:text-chocolate"
        >
          ×
        </button>
      </dialog>
    </section>
  )
}
