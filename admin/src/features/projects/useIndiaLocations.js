import { useEffect, useState } from 'react'

let loaded = null

/** India's states/UTs with their cities (src/data/indiaLocations.json), loaded on first use. */
export function useIndiaLocations() {
  const [data, setData] = useState(loaded)
  useEffect(() => {
    if (loaded) return undefined
    let active = true
    import('../../data/indiaLocations.json').then((module) => {
      loaded = module.default.states
      if (active) setData(loaded)
    })
    return () => {
      active = false
    }
  }, [])
  return data
}

/** Official spelling of a state/city typed in any case (for projects saved before the pickers existed). */
export const matchName = (list, value) => (value ? (list.find((name) => name.toLowerCase() === value.trim().toLowerCase()) ?? value) : '')
