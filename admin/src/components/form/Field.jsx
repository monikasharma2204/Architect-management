import { useId } from 'react'
import { cn } from '../../utils/cn'
import { INPUT } from './formUtils'


/** Label + control + hint/error. `children` receives the props to spread on the control. */
export function Field({ label, hint, error, required, className, children }) {
  const id = useId()
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium text-chocolate">
        {label}
        {required && <span className="text-danger"> *</span>}
      </label>
      <div className="mt-1.5">{children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': describedBy, required })}</div>
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="mt-1 text-xs text-muted">
            {hint}
          </p>
        )
      )}
    </div>
  )
}

export function TextField({ label, hint, error, required, className, inputClassName, ...input }) {
  return (
    <Field label={label} hint={hint} error={error} required={required} className={className}>
      {(props) => <input {...props} {...input} className={cn(INPUT, inputClassName)} />}
    </Field>
  )
}

export function TextAreaField({ label, hint, error, required, className, ...input }) {
  return (
    <Field label={label} hint={hint} error={error} required={required} className={className}>
      {(props) => <textarea rows={3} {...props} {...input} className={cn(INPUT, 'py-2.5')} />}
    </Field>
  )
}

/** `options`: [{ value, label }]. `placeholder` adds an empty first option. */
export function SelectField({ label, hint, error, required, className, options, placeholder, ...select }) {
  return (
    <Field label={label} hint={hint} error={error} required={required} className={className}>
      {(props) => (
        <select {...props} {...select} className={cn(INPUT, 'pr-8')}>
          {placeholder != null && <option value="">{placeholder}</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  )
}

export function Checkbox({ label, description, className, ...input }) {
  return (
    <label className={cn('flex min-h-11 cursor-pointer items-start gap-3 py-1', input.disabled && 'cursor-not-allowed opacity-60', className)}>
      <input type="checkbox" {...input} className="mt-0.5 size-4 shrink-0 accent-chocolate" />
      <span className="min-w-0">
        <span className="block text-sm text-charcoal">{label}</span>
        {description && <span className="block text-xs text-muted">{description}</span>}
      </span>
    </label>
  )
}
