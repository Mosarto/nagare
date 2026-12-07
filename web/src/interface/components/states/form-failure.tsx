import { type Failure, FailureKind } from '../../../models/failure'
import { useCountdown } from '../../hooks/countdown'

const TEXT: Partial<Record<FailureKind, string>> = {
  [FailureKind.Unauthorized]: 'E-mail ou senha incorretos.',
  [FailureKind.Conflict]: 'Este e-mail já está cadastrado.',
  [FailureKind.Invalid]: 'Confira o e-mail e a senha (mínimo de 8 caracteres).',
  [FailureKind.RateLimited]: 'Muitas tentativas seguidas.',
  [FailureKind.Offline]: 'Sem conexão. Verifique a internet e tente de novo.',
  [FailureKind.Unavailable]: 'Serviço indisponível no momento.',
}

export function FormFailure({ failure }: { failure: Failure }) {
  const waits = failure.kind === FailureKind.RateLimited || failure.kind === FailureKind.Unavailable
  const left = useCountdown(waits ? failure.retryAfterSec : null, failure)
  const text = TEXT[failure.kind] ?? 'Algo deu errado. Tente de novo.'
  return (
    <p role="alert" className="field error">
      {text}
      {waits && left > 0 ? ` Tente de novo em ${left} s.` : ''}
    </p>
  )
}
