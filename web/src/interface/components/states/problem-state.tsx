import { Link } from '@tanstack/react-router'
import { type Failure, FailureKind } from '../../../models/failure'
import { useCountdown } from '../../hooks/countdown'
import { Button } from '../ui/button'
import { Icon, type IconName } from '../ui/icon'
import { NotFoundState } from './not-found-state'
import './states.css'

interface Copy {
  icon: IconName
  title: string
  text: string
}

const COPY: Record<FailureKind, Copy> = {
  [FailureKind.NotFound]: {
    icon: 'search',
    title: 'Não encontramos isso',
    text: 'O que você procurou não existe ou saiu do ar.',
  },
  [FailureKind.RateLimited]: {
    icon: 'clock',
    title: 'Calma, são muitos pedidos',
    text: 'Você fez muitas buscas em pouco tempo. Aguarde um instante e tente de novo.',
  },
  [FailureKind.Unavailable]: {
    icon: 'alert',
    title: 'Serviço indisponível',
    text: 'Não conseguimos buscar o conteúdo agora. Costuma voltar em instantes.',
  },
  [FailureKind.Offline]: {
    icon: 'offline',
    title: 'Sem conexão',
    text: 'Verifique sua internet. O que já foi carregado continua disponível.',
  },
  [FailureKind.Unauthorized]: {
    icon: 'user',
    title: 'Entre para continuar',
    text: 'Esta ação precisa de uma conta.',
  },
  [FailureKind.Conflict]: {
    icon: 'alert',
    title: 'Isso já existe',
    text: 'Já há um registro com esses dados.',
  },
  [FailureKind.Invalid]: {
    icon: 'alert',
    title: 'Pedido inválido',
    text: 'Confira os dados e tente de novo.',
  },
  [FailureKind.Unknown]: {
    icon: 'alert',
    title: 'Algo deu errado',
    text: 'Aconteceu um erro inesperado. Tente de novo em instantes.',
  },
}

export function ProblemState({
  failure,
  onRetry,
  heading: Heading = 'h1',
}: {
  failure: Failure
  onRetry?: () => void
  heading?: 'h1' | 'h2'
}) {
  const copy = COPY[failure.kind]
  const waits = failure.kind === FailureKind.RateLimited || failure.kind === FailureKind.Unavailable
  const left = useCountdown(waits ? failure.retryAfterSec : null, failure)
  if (failure.kind === FailureKind.NotFound)
    return <NotFoundState heading={Heading} title={copy.title} text={copy.text} icon={copy.icon} />
  const canRetry = onRetry && failure.kind !== FailureKind.Unauthorized

  return (
    <section className="state">
      <Icon name={copy.icon} />
      <Heading>{copy.title}</Heading>
      <div className="live" role="status">
        <p>{copy.text}</p>
        {waits && failure.retryAfterSec ? (
          <p>{left > 0 ? `Tente de novo em ${left} s.` : 'Já pode tentar de novo.'}</p>
        ) : null}
      </div>
      <div className="actions" style={{ justifyContent: 'center' }}>
        {canRetry && (
          <Button variant="mesh" onClick={onRetry} disabled={waits && left > 0}>
            Tentar de novo
          </Button>
        )}
        {failure.kind === FailureKind.Unauthorized && (
          <Link to="/entrar" className="btn btn-light">
            Entrar
          </Link>
        )}
        <Link to="/" className="btn btn-ghost">
          Ir para o início
        </Link>
      </div>
      {failure.requestId && <small>Código: {failure.requestId}</small>}
    </section>
  )
}
