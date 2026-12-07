import type { ReactNode } from 'react'
import { MeshText } from '../../mesh/text'
import { ArtImage } from '../media/art-image'
import { ButtonLink } from '../ui/button'
import { Icon, type IconName } from '../ui/icon'
import './states.css'

export interface LostAction {
  to: '/' | '/animes' | '/filmes' | '/generos' | '/busca'
  label: string
  icon?: IconName
}

const DEFAULTS: readonly LostAction[] = [
  { to: '/', label: 'Ir para o início', icon: 'home' },
  { to: '/animes', label: 'Ver animes', icon: 'tv' },
  { to: '/generos', label: 'Ver gêneros' },
  { to: '/busca', label: 'Buscar', icon: 'search' },
]

interface NotFoundStateProps {
  title: string
  text: string
  code?: string
  icon?: IconName
  art?: { image: string | null; name: string | null }
  actions?: readonly LostAction[]
  heading?: 'h1' | 'h2'
  children?: ReactNode
}

export function NotFoundState({
  title,
  text,
  code,
  icon,
  art,
  actions = DEFAULTS,
  heading: Heading = 'h1',
  children,
}: NotFoundStateProps) {
  return (
    <section className="lost" aria-labelledby="lost-title">
      {code && (
        <p className="lost-code" aria-hidden="true">
          <MeshText>{code}</MeshText>
        </p>
      )}
      {!code && !art && icon && (
        <span className="lost-icon" aria-hidden="true">
          <Icon name={icon} />
        </span>
      )}
      {art && (
        <span className="lost-art" aria-hidden={art.name ? undefined : true}>
          <span className="poster">
            <ArtImage src={art.image} width={200} height={300} />
          </span>
          {art.name && <b>{art.name}</b>}
        </span>
      )}
      <Heading id="lost-title" className="lost-title">
        {title}
      </Heading>
      <p className="lost-text">{text}</p>
      <div className="actions">
        {actions.map((action, index) => (
          <ButtonLink key={action.to + action.label} variant={index === 0 ? 'mesh' : 'ghost'} to={action.to}>
            {action.icon && <Icon name={action.icon} />}
            {action.label}
          </ButtonLink>
        ))}
      </div>
      {children}
    </section>
  )
}
