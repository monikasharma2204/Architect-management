import { useId } from 'react'

const controlBase =
  'w-full border bg-white px-4 text-base text-charcoal transition-colors duration-300 placeholder:text-muted/60 focus:border-chocolate focus:outline-none'

/**
 * Labelled form control with an optional hint and error message.
 * `as` picks the control: "input" (default), "select" (pass <option>s as children) or "textarea".
 * `required` adds the asterisk to the label.
 */
export default function FormField({ label, error, hint, as = 'input', className = '', children, required, ...controlProps }) {
  const controlId = useId()
  const messageId = `${controlId}-message`
  const message = error || hint
  const Control = as
  const sizing = as === 'textarea' ? 'min-h-40 resize-y py-3 leading-relaxed' : 'h-13'
  const select = as === 'select' ? 'cursor-pointer' : ''

  return (
    <div className={`grid gap-2 ${className}`}>
      <label htmlFor={controlId} className="eyebrow text-chocolate">
        {label}
        {required && (
          <span aria-hidden="true" className="text-bronze">
            {' '}*
          </span>
        )}
      </label>
      <Control
        id={controlId}
        aria-invalid={Boolean(error)}
        aria-required={required || undefined}
        aria-describedby={message ? messageId : undefined}
        className={`${controlBase} ${sizing} ${select} ${
          error ? 'border-[#9b3b2a]' : 'border-line-strong hover:border-chocolate/50'
        }`}
        {...controlProps}
      >
        {children}
      </Control>
      {message && (
        <p id={messageId} className={`text-sm ${error ? 'text-[#9b3b2a]' : 'text-muted'}`}>
          {message}
        </p>
      )}
    </div>
  )
}
