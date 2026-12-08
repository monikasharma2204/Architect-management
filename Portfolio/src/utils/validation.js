const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// Indian mobile numbers: 10 digits starting 6–9, optionally with +91 / 0 in front.
const MOBILE_PATTERN = /^(?:\+?91|0)?[6-9]\d{9}$/
const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,30}$/

export function validateLogin({ email, mobile, username }) {
  const errors = {}
  if (!email.trim()) errors.email = 'Enter your e-mail address.'
  else if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Enter a valid e-mail address, like name@example.com.'

  const digits = mobile.replace(/[\s-]/g, '')
  if (!digits) errors.mobile = 'Enter your mobile number.'
  else if (!MOBILE_PATTERN.test(digits)) errors.mobile = 'Enter a 10-digit mobile number.'

  if (!username.trim()) errors.username = 'Enter your username.'
  else if (!USERNAME_PATTERN.test(username.trim()))
    errors.username = 'Use 3–30 letters, numbers, dots, dashes or underscores.'

  return errors
}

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
