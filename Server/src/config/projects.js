/** Project types offered in the Admin app. The summary cards count Commercial, Residential and Industrial. */
export const PROJECT_TYPES = ['Commercial', 'Residential', 'Industrial', 'Retail', 'Hospitality', 'Institutional', 'Interior']

/** Timeline filter on the Projects page. "Ending soon" uses the dashboard's Starting Soon window. */
export const PROJECT_TIMELINES = ['ongoing', 'upcoming', 'ending_soon', 'overdue', 'completed']

export const PROJECT_SORTS = ['updated', 'newest', 'name', 'start', 'end', 'progress']

/** Cover images: resized in the browser, stored in PostgreSQL. */
export const COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const COVER_MAX_BYTES = 3 * 1024 * 1024
