import { Elysia } from 'elysia'
import {
  contractToCatalogKind,
  contractToContentRef,
  homeToContract,
  pageToContract,
  searchHitsToContract,
  titleToContract,
} from '../../adapters/catalog'
import type { Components } from '../../components'
import {
  catalogParams,
  categoryParams,
  contentParams,
  pageQuery,
  searchQuery,
} from '../../contract/in/catalog'
import { getCatalogPage, getCategoryPage, getHome, getSearchHits, getTitle } from '../../controllers/catalog'
import { type CatalogFailure, CatalogFailureKind } from '../../models/catalog'
import { cachedJson } from './http-cache'
import { Problem, providerProblem, valueOrThrow } from './problem'

function catalogProblem(failure: CatalogFailure): Problem {
  if (failure.kind === CatalogFailureKind.InvalidQuery)
    return new Problem(400, 'validation', 'query must have 2 to 100 characters')
  return providerProblem(failure)
}

export function catalogRoutes(components: Components) {
  return new Elysia({ name: 'catalog', prefix: '/v1' })
    .get(
      '/home',
      async (context) => {
        const home = valueOrThrow(await getHome(components), catalogProblem)
        return cachedJson(context, home.value, () => homeToContract(home))
      },
      {
        detail: {
          tags: ['Catalog'],
          summary: 'Home screen',
          description:
            'Banners and sections of the home screen, from the first provider that answers (`provider` says which). Cached for 5 min.',
        },
      },
    )
    .get(
      '/search',
      async (context) => {
        const hits = valueOrThrow(await getSearchHits(context.query.q, components), catalogProblem)
        return cachedJson(context, hits.value, () => searchHitsToContract(hits))
      },
      {
        query: searchQuery(),
        detail: { tags: ['Catalog'], summary: 'Search by name' },
      },
    )
    .get(
      '/catalog/:kind',
      async (context) => {
        const query = { kind: contractToCatalogKind(context.params.kind), page: context.query.page ?? 1 }
        const page = valueOrThrow(await getCatalogPage(query, components), catalogProblem)
        return cachedJson(context, page.value, () => pageToContract(page))
      },
      {
        params: catalogParams(),
        query: pageQuery(),
        detail: { tags: ['Catalog'], summary: 'Paginated catalog of animes or movies' },
      },
    )
    .get(
      '/categories/:slug',
      async (context) => {
        const query = { category: context.params.slug, page: context.query.page ?? 1 }
        const page = valueOrThrow(await getCategoryPage(query, components), catalogProblem)
        return cachedJson(context, page.value, () => pageToContract(page))
      },
      {
        params: categoryParams(),
        query: pageQuery(),
        detail: { tags: ['Catalog'], summary: 'Titles of a genre (for example, acao)' },
      },
    )
    .get(
      '/titles/:id',
      async (context) => {
        const ref = contractToContentRef(context.params.id)
        const title = valueOrThrow(await getTitle(ref, components), catalogProblem)
        return cachedJson(context, title.value, () => titleToContract(title))
      },
      {
        params: contentParams(),
        detail: {
          tags: ['Catalog'],
          summary: 'Details of an anime, movie or episode',
          description:
            'Cover, synopsis, info, genres and seasons with their episodes. The `id` (`provider:key`) comes ' +
            'from the listings. For the id of an episode or a movie, `players` lists the player options.',
        },
      },
    )
}
