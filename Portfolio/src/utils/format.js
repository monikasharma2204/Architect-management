export const phoneHref = (phone) => `tel:${phone.replace(/[^\d+]/g, '')}`

export const emailHref = (email) => `mailto:${email}`

export const mapHref = (address) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`

export const padNumber = (value) => String(value).padStart(2, '0')

export const initialsOf = (name) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase())
    .slice(0, 2)
    .join('')

/** One mailto link that addresses every e-mail in the list. */
export const emailAllHref = (emails) => `mailto:${emails.join(',')}`

export const locationMapHref = (location) => location.mapUrl || mapHref(location.address)
