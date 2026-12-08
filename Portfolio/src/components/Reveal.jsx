import { useEffect, useRef, useState } from 'react'

/** Fades its children up once when they scroll into view. Turned off for reduced motion. */
export default function Reveal({ as: Tag = 'div', delay = 0, className = '', children, ...rest }) {
  const ref = useRef(null)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    const element = ref.current
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true)
          observer.disconnect()
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const motion = isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'

  return (
    <Tag
      ref={ref}
      className={`transition duration-700 ease-elegant motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:transition-none ${motion} ${className}`}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
      {...rest}
    >
      {children}
    </Tag>
  )
}
