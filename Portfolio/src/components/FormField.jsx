import { useId } from 'react'

/** Labelled text input with an optional hint and error message. */
export default function FormField({ label, error, hint, className = '', ...inputProps }) {
  const inputId = useId()
  const messageId = `${inputId}-message`
  const message = error || hint

  return (
    <div className={`grid gap-2 ${className}`}>
      <label htmlFor={inputId} className="eyebrow text-chocolate">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={message ? messageId : undefined}
        className={`h-13 w-full border bg-white px-4 text-base text-charcoal transition-colors duration-300 placeholder:text-muted/60 focus:border-chocolate focus:outline-none ${
          error ? 'border-[#9b3b2a]' : 'border-line-strong hover:border-chocolate/50'
        }`}
        {...inputProps}
      />
      {message && (
        <p id={messageId} className={`text-sm ${error ? 'text-[#9b3b2a]' : 'text-muted'}`}>
          {message}
        </p>
      )}
    </div>
  )
}
