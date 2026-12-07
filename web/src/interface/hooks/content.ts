import { type UseQueryResult, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Components } from '../../components'
import {
  getCatalogPage,
  getCategoryPage,
  getHome,
  getSearchResult,
  getTitle,
} from '../../controllers/catalog'
import { openPlayer } from '../../controllers/player'
import { findMovie, type KnownMovie } from '../../controllers/text'
import type { CatalogKind, Home, Page, Player, SearchResult, Title } from '../../models/content'
import type { Either } from '../../models/either'
import type { Failure } from '../../models/failure'
import { useComponents } from '../context'
import { FailureError } from '../failure'
import { STALE } from '../query-client'

export const SEARCH_MIN_LENGTH = 2

export function unwrap<V>(result: Either<V, Failure>): V {
  if (!result.ok) throw new FailureError(result.error)
  return result.value
}

export function useHome(): UseQueryResult<Home> {
  const components = useComponents()
  return useQuery({ queryKey: ['content', 'home'], queryFn: async () => unwrap(await getHome(components)) })
}

export function useSearchResult(query: string): UseQueryResult<SearchResult> {
  const components = useComponents()
  const text = query.trim()
  return useQuery({
    queryKey: ['content', 'search', text.toLowerCase()],
    queryFn: async () => unwrap(await getSearchResult(text, components)),
    enabled: text.length >= SEARCH_MIN_LENGTH,
  })
}

export function useCatalogPage(kind: CatalogKind, page: number): UseQueryResult<Page> {
  const components = useComponents()
  return useQuery({
    queryKey: ['content', 'catalog', kind, page],
    queryFn: async () => unwrap(await getCatalogPage(kind, page, components)),
  })
}

export function useCategoryPage(slug: string, page: number): UseQueryResult<Page> {
  const components = useComponents()
  return useQuery({
    queryKey: ['content', 'category', slug, page],
    queryFn: async () => unwrap(await getCategoryPage(slug, page, components)),
  })
}

export const titleQuery = (id: string, components: Components) => ({
  queryKey: ['content', 'title', id] as const,
  queryFn: async () => unwrap(await getTitle(id, components)),
  staleTime: STALE.title,
})

export function useTitle(id: string): UseQueryResult<Title> {
  const components = useComponents()
  return useQuery({ ...titleQuery(id, components), enabled: id !== '' })
}

export function usePlayer(id: string | null): UseQueryResult<Player> {
  const components = useComponents()
  return useQuery({
    queryKey: ['player', id],
    queryFn: async () => unwrap(await openPlayer(id as string, components)),
    enabled: id !== null,
    staleTime: 0,
    gcTime: 0,
  })
}

export function useKnownMovie(id: string): KnownMovie | null {
  const client = useQueryClient()
  const pages = [
    ...client.getQueriesData<Page>({ queryKey: ['content', 'catalog'] }),
    ...client.getQueriesData<Page>({ queryKey: ['content', 'category'] }),
  ].flatMap(([, data]) => (data ? [data] : []))
  const searches = client
    .getQueriesData<SearchResult>({ queryKey: ['content', 'search'] })
    .flatMap(([, data]) => (data ? [data] : []))
  return findMovie(id, { home: client.getQueryData<Home>(['content', 'home']), pages, searches })
}
