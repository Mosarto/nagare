import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { type NavPlace, Section } from '../../../controllers/nav'
import { useSession } from '../../hooks/session'
import { MeshLayer } from '../../mesh/layer'
import { MeshMark } from '../../mesh/mark'
import { Icon, type IconName } from '../ui/icon'
import { BrandLink } from './brand-link'

type NavTarget = '/' | '/animes' | '/filmes' | '/minha-lista' | '/configuracoes' | '/entrar'

interface ItemProps {
  to: NavTarget
  label: string
  icon: IconName
  section: Section
  place: NavPlace
  children?: ReactNode
}

function NavItem({ to, label, icon, section, place, children }: ItemProps) {
  const here = place.section === section
  const exact = here && place.exact
  const inside = here && !place.exact
  return (
    <li data-tip={label}>
      <Link
        to={to}
        aria-label={label}
        className="nav-item"
        aria-current={exact ? 'page' : inside ? 'true' : undefined}
      >
        {exact && <MeshLayer />}
        {inside && (
          <span aria-hidden className="nav-dot mesh-host">
            <MeshLayer />
          </span>
        )}
        {children ?? <Icon name={icon} />}
      </Link>
    </li>
  )
}

export function Nav({ place }: { place: NavPlace }) {
  const { user } = useSession()
  return (
    <nav aria-label="Principal" className="side">
      <BrandLink className="side-brand" orphan={place.section === null}>
        <MeshMark />
      </BrandLink>
      <ul className="nav">
        <NavItem to="/" label="Início" icon="home" section={Section.Home} place={place} />
        <NavItem to="/animes" label="Animes" icon="tv" section={Section.Animes} place={place} />
        <NavItem to="/filmes" label="Filmes" icon="film" section={Section.Movies} place={place} />
        <NavItem
          to="/minha-lista"
          label="Biblioteca"
          icon="library"
          section={Section.Library}
          place={place}
        />
      </ul>
      <ul className="nav low">
        {user ? (
          <NavItem
            to="/configuracoes"
            label="Conta e configurações"
            icon="user"
            section={Section.Settings}
            place={place}
          >
            <span className="avatar">{user.email.charAt(0)}</span>
          </NavItem>
        ) : (
          <>
            <NavItem
              to="/configuracoes"
              label="Configurações"
              icon="settings"
              section={Section.Settings}
              place={place}
            />
            <NavItem to="/entrar" label="Entrar" icon="user" section={Section.Account} place={place} />
          </>
        )}
      </ul>
    </nav>
  )
}
