import { type FormEvent, useEffect, useRef, useState } from 'react'
import { checkCredentials } from '../../../controllers/auth'
import { type Failure, FailureKind } from '../../../models/failure'
import { CredentialsProblem } from '../../../models/user'
import { useCountdown } from '../../hooks/countdown'
import { FormFailure } from '../states/form-failure'
import { Button } from './button'
import { FormField } from './form-field'
import { Icon } from './icon'

interface Props {
  submitLabel: string
  pending: boolean
  failure: Failure | null
  autocompletePassword: 'current-password' | 'new-password'
  onSubmit: (credentials: { email: string; password: string }) => void
}

export function CredentialsForm({ submitLabel, pending, failure, autocompletePassword, onSubmit }: Props) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [shown, setShown] = useState(false)
  const [problems, setProblems] = useState<CredentialsProblem[]>([])
  const emailInput = useRef<HTMLInputElement>(null)
  const passwordInput = useRef<HTMLInputElement>(null)
  const isNew = autocompletePassword === 'new-password'
  const waiting = useCountdown(
    failure?.kind === FailureKind.RateLimited ? failure.retryAfterSec : null,
    failure,
  )

  useEffect(() => {
    if (!failure) return
    if (failure.kind === FailureKind.Conflict || failure.kind === FailureKind.Invalid)
      emailInput.current?.focus()
    else if (failure.kind === FailureKind.Unauthorized) passwordInput.current?.select()
  }, [failure])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const found = checkCredentials({ email, password })
    setProblems(found)
    if (found.length === 0) return onSubmit({ email, password })
    const first = found.includes(CredentialsProblem.Email) ? emailInput : passwordInput
    first.current?.focus()
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <FormField
        ref={emailInput}
        label="E-mail"
        type="email"
        name="email"
        autoComplete="email"
        inputMode="email"
        autoCapitalize="none"
        spellCheck={false}
        required
        value={email}
        onChange={(event) => {
          setEmail(event.target.value)
          setProblems((found) => found.filter((problem) => problem !== CredentialsProblem.Email))
        }}
        error={problems.includes(CredentialsProblem.Email) ? 'Informe um e-mail válido.' : null}
      />
      <FormField
        ref={passwordInput}
        label="Senha"
        type={shown ? 'text' : 'password'}
        name="password"
        autoComplete={autocompletePassword}
        autoCapitalize="none"
        spellCheck={false}
        required
        value={password}
        onChange={(event) => {
          setPassword(event.target.value)
          setProblems((found) => found.filter((problem) => problem !== CredentialsProblem.PasswordLength))
        }}
        hint={isNew ? 'De 8 a 128 caracteres.' : undefined}
        error={
          problems.includes(CredentialsProblem.PasswordLength)
            ? isNew
              ? 'A senha precisa ter de 8 a 128 caracteres.'
              : password === ''
                ? 'Informe a senha.'
                : 'E-mail ou senha incorretos.'
            : null
        }
        trailing={
          <button
            type="button"
            className="ibtn field-toggle"
            aria-label={shown ? 'Ocultar senha' : 'Mostrar senha'}
            aria-pressed={shown}
            onClick={() => setShown((value) => !value)}
          >
            <Icon name={shown ? 'eye-off' : 'eye'} />
          </button>
        }
      />
      {failure && <FormFailure failure={failure} />}
      <Button type="submit" variant="mesh" disabled={pending || waiting > 0}>
        {pending ? 'Aguarde…' : waiting > 0 ? `Tente em ${waiting} s` : submitLabel}
      </Button>
    </form>
  )
}
