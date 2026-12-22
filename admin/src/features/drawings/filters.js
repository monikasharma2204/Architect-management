/** Register filters: empty values and a check for "any filter set". */
export const EMPTY_FILTERS = { q: '', disciplineId: '', level: '', classification: '', approval: '', revision: '', from: '', to: '' }
export const hasFilters = (filters) => Object.values(filters).some(Boolean)
