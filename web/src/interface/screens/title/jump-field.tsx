import { type FormEvent, useId, useState } from 'react'
import { Icon } from '../../components/ui/icon'

export function JumpField({ total, onJump }: { total: number; onJump: (number: number) => void }) {
  const inputId = useId()
  const hintId = useId()
  const [error, setError] = useState<string | null>(null)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const field = event.currentTarget.elements.namedItem('episodio') as HTMLInputElement
    const value = Number(field.value.trim())
    if (!Number.isInteger(value) || value < 1 || value > total) {
      setError(`Digite um número de 1 a ${total}.`)
      return
    }
    setError(null)
    onJump(value)
  }

  return (
    <form className="jump" onSubmit={submit} noValidate>
      <label htmlFor={inputId}>Ir para o episódio</label>
      <div className="jump-row">
        <input
          id={inputId}
          name="episodio"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder={`1 a ${total}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={hintId}
          onChange={() => setError(null)}
        />
        <button type="submit" className="btn btn-ghost btn-sm" aria-label="Ir para o episódio digitado">
          Ir
          <Icon name="right" />
        </button>
      </div>
      <p id={hintId} className={`jump-hint${error ? ' error' : ''}`} role="status">
        {error ?? ''}
      </p>
    </form>
  )
}
