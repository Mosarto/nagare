import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  Outlet,
} from '@tanstack/react-router'
import { AppShell } from './components/shell/app-shell'
import { parsePage } from './lib/format'
import { NotFoundScreen } from './screens/not-found'

const rootRoute = createRootRoute({
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
  notFoundComponent: NotFoundScreen,
})

const pageSearch = (search: Record<string, unknown>): { page?: number } => {
  const page = parsePage(search.page)
  return page ? { page } : {}
}

const positive = (raw: unknown): number | undefined => {
  const n = typeof raw === 'number' ? raw : Number(raw)
  return Number.isInteger(n) && n >= 1 ? n : undefined
}

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: lazyRouteComponent(() => import('./screens/home')),
})

const searchRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/busca',
  validateSearch: (search: Record<string, unknown>): { q: string } => ({
    q: typeof search.q === 'string' ? search.q : '',
  }),
  component: lazyRouteComponent(() => import('./screens/search')),
})

const animesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/animes',
  validateSearch: pageSearch,
  component: lazyRouteComponent(() => import('./screens/catalog'), 'AnimesScreen'),
})

const moviesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/filmes',
  validateSearch: pageSearch,
  component: lazyRouteComponent(() => import('./screens/catalog'), 'MoviesScreen'),
})

const categoryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/categoria/$slug',
  validateSearch: pageSearch,
  component: lazyRouteComponent(() => import('./screens/category')),
})

const genresRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/generos',
  component: lazyRouteComponent(() => import('./screens/genres')),
})

const savedRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/minha-lista',
  validateSearch: (search: Record<string, unknown>): { ordem?: 'az' } =>
    search.ordem === 'az' ? { ordem: 'az' } : {},
  component: lazyRouteComponent(() => import('./screens/saved')),
})

const historyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/historico',
  component: lazyRouteComponent(() => import('./screens/history')),
})

const titleRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/titulo/$id',
  validateSearch: (search: Record<string, unknown>): { temporada?: number; faixa?: number } => {
    const temporada = positive(search.temporada)
    const faixa = positive(search.faixa)
    return { ...(temporada ? { temporada } : {}), ...(faixa ? { faixa } : {}) }
  },
  component: lazyRouteComponent(() => import('./screens/title')),
})

const watchRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/assistir/$id',
  component: lazyRouteComponent(() => import('./screens/watch')),
})

const signInRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/entrar',
  component: lazyRouteComponent(() => import('./screens/sign-in')),
})

const signUpRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/criar-conta',
  component: lazyRouteComponent(() => import('./screens/sign-up')),
})

const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/configuracoes',
  component: lazyRouteComponent(() => import('./screens/settings')),
})

const routeTree = rootRoute.addChildren([
  homeRoute,
  searchRoute,
  animesRoute,
  moviesRoute,
  categoryRoute,
  genresRoute,
  savedRoute,
  historyRoute,
  titleRoute,
  watchRoute,
  signInRoute,
  signUpRoute,
  settingsRoute,
])

export const router = createRouter({ routeTree, scrollRestoration: true })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
