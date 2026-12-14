/** Shared input styles and helpers for forms. */

export const INPUT =
  'block min-h-11 w-full rounded-lg border border-line-strong bg-white px-3 text-sm text-charcoal placeholder:text-muted/70 focus:border-bronze focus:outline-none disabled:cursor-not-allowed disabled:bg-ivory disabled:text-muted aria-[invalid=true]:border-danger'

/** Turns an ApiError from the Server into { field: message } for the form, plus a general message. */
export function formErrors(error) {
  if (!error) return { fields: {}, message: null }
  const fields = {}
  for (const detail of Array.isArray(error.details) ? error.details : []) {
    if (detail?.path && !fields[detail.path]) fields[detail.path] = detail.message
  }
  return { fields, message: Object.keys(fields).length ? 'Please check the highlighted fields.' : error.message }
}
