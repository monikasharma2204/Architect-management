import { useEffect } from 'react'
import { company } from '../data/company.js'

export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | ${company.name}` : `${company.name} | Construction and Interior Execution, Jaipur`
  }, [title])
}
