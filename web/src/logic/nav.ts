import { TitleKind } from '../models/content'

export const Section = {
  Home: 'home',
  Animes: 'animes',
  Movies: 'movies',
  Library: 'library',
  Search: 'search',
  Settings: 'settings',
  Account: 'account',
} as const
export type Section = (typeof Section)[keyof typeof Section]

export interface NavPlace {
  section: Section | null
  exact: boolean
}

const within = (pathname: string, base: string): boolean =>
  pathname === base || pathname.startsWith(`${base}/`)

function sectionOfTitle(kind: TitleKind | null, cameFrom: Section | null): Section {
  if (kind === TitleKind.Series) return Section.Animes
  if (kind === TitleKind.Playable) return Section.Movies
  return cameFrom === Section.Movies ? Section.Movies : Section.Animes
}

export function placeOf(pathname: string, kind: TitleKind | null, cameFrom: Section | null): NavPlace {
  if (pathname === '/') return { section: Section.Home, exact: true }
  if (within(pathname, '/animes')) return { section: Section.Animes, exact: true }
  if (within(pathname, '/filmes')) return { section: Section.Movies, exact: true }
  if (within(pathname, '/minha-lista') || within(pathname, '/historico')) {
    return { section: Section.Library, exact: true }
  }
  if (within(pathname, '/generos')) return { section: Section.Animes, exact: false }
  if (within(pathname, '/busca')) return { section: Section.Search, exact: true }
  if (within(pathname, '/configuracoes')) return { section: Section.Settings, exact: true }
  if (within(pathname, '/entrar') || within(pathname, '/criar-conta')) {
    return { section: Section.Account, exact: true }
  }
  if (within(pathname, '/categoria')) return { section: Section.Animes, exact: false }
  if (within(pathname, '/titulo') || within(pathname, '/assistir')) {
    return { section: sectionOfTitle(kind, cameFrom), exact: false }
  }
  return { section: null, exact: false }
}

export function nextCameFrom(previous: Section | null, place: NavPlace): Section | null {
  return place.section === Section.Animes || place.section === Section.Movies ? place.section : previous
}

export interface SubNavItem {
  label: string
  to: '/animes' | '/generos' | '/minha-lista' | '/historico'
  current: 'page' | 'true' | null
}

export interface SubNav {
  label: string
  items: SubNavItem[]
}

export function subNavOf(pathname: string): SubNav | null {
  if (within(pathname, '/animes') || within(pathname, '/generos') || within(pathname, '/categoria')) {
    const catalog = within(pathname, '/animes')
    const exactGenres = within(pathname, '/generos')
    return {
      label: 'Animes',
      items: [
        { label: 'Catálogo', to: '/animes', current: catalog ? 'page' : null },
        { label: 'Gêneros', to: '/generos', current: exactGenres ? 'page' : catalog ? null : 'true' },
      ],
    }
  }
  if (within(pathname, '/minha-lista') || within(pathname, '/historico')) {
    return {
      label: 'Biblioteca',
      items: [
        {
          label: 'Minha lista',
          to: '/minha-lista',
          current: within(pathname, '/minha-lista') ? 'page' : null,
        },
        { label: 'Histórico', to: '/historico', current: within(pathname, '/historico') ? 'page' : null },
      ],
    }
  }
  return null
}
