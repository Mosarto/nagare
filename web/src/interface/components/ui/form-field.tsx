import { type ComponentProps, type ReactNode, useId } from 'react'

interface FormFieldProps extends Omit<ComponentProps<'input'>, 'id'> {
  label: string
  error?: string | null
  hint?: string
  trailing?: ReactNode
  live?: 'alert' | 'polite'
}

export function FormField({ label, error, hint, trailing, live = 'alert', ...input }: FormFieldProps) {
  const id = useId()
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className={trailing ? 'field-box has-trailing' : 'field-box'}>
        <input id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />
        {trailing}
      </div>
      {live === 'polite' ? (
        <span aria-live="polite" className="field-live">
          {error ? (
            <span id={`${id}-error`} className="error">
              {error}
            </span>
          ) : hint ? (
            <span id={`${id}-hint`} className="hint">
              {hint}
            </span>
          ) : null}
        </span>
      ) : error ? (
        <span id={`${id}-error`} className="error" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span id={`${id}-hint`} className="hint">
          {hint}
        </span>
      ) : null}
    </div>
  )
}
