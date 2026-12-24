const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// Indian mobile numbers: 10 digits starting 6–9, optionally with +91 / 0 in front.
const MOBILE_PATTERN = /^(?:\+?91|0)?[6-9]\d{9}$/

/** Enquiry form: name, location, type, brief and consent are required; e-mail and phone are optional. */
export function validateEnquiry({ name, email, phone, location, projectType, brief, consent }) {
  const errors = {}
  if (!name.trim()) errors.name = 'Enter your name.'
  if (email.trim() && !EMAIL_PATTERN.test(email.trim())) errors.email = 'Enter a valid e-mail address, like name@example.com.'

  const digits = phone.replace(/[\s-]/g, '')
  if (digits && !MOBILE_PATTERN.test(digits)) errors.phone = 'Enter a 10-digit mobile number.'

  if (!location.trim()) errors.location = 'Enter where the project is.'
  if (!projectType) errors.projectType = 'Choose a project type.'
  if (!brief.trim()) errors.brief = 'Tell us a little about the brief and the site.'
  if (!consent) errors.consent = 'Please agree so we can reply to your enquiry.'
  return errors
}
