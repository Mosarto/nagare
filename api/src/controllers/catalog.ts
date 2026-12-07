import type { Components } from '../components'
import { normalizeQuery } from '../logic/catalog'
import { resolveRef, worstFailure } from '../logic/provider'
import { CATALOG_POLICY } from '../models/cache'
import { CatalogFailureKind, type CatalogResult } from '../models/catalog'
import type {
  Card,
  CatalogPageQuery,
  CategoryPageQuery,
  ContentRefInput,
  Home,
  Page,
  SearchHit,
  Title,
} from '../models/content'
import { err, ok } from '../models/either'
import {
  type Provider,
  type ProviderFailure,
  ProviderFailureKind,
  type ProviderOutcome,
} from '../models/provider'

type Sources = Pick<Components, 'providers' | 'providerOrder' | 'cache' | 'logger'>

export function getHome(components: Sources): Promise<CatalogResult<Home>> {
  const { providers, cache } = components
  return fromFirstAvailable(components, (provider) =>
    cache.getOrLoad(`${provider}:home`, () => providers[provider].home(), CATALOG_POLICY.home),
  )
}

export async function getSearchHits(
  rawQuery: string,
  components: Sources,
): Promise<CatalogResult<SearchHit[]>> {
  const query = normalizeQuery(rawQuery)
  if (!query) return err({ kind: CatalogFailureKind.InvalidQuery })
  const { providers, cache } = components
  return fromFirstAvailable(components, (provider) =>
    cache.getOrLoad(
      `${provider}:search:${query}`,
      () => providers[provider].search(query),
      CATALOG_POLICY.search,
    ),
  )
}

export function getCatalogPage(
  { kind, page }: CatalogPageQuery,
  components: Sources,
): Promise<CatalogResult<Page<Card>>> {
  const { providers, cache } = components
  return fromFirstAvailable(components, (provider) =>
    cache.getOrLoad(
      `${provider}:catalog:${kind}:${page}`,
      () => providers[provider].catalog(kind, page),
      CATALOG_POLICY.listing,
    ),
  )
}

export function getCategoryPage(
  { category, page }: CategoryPageQuery,
  components: Sources,
): Promise<CatalogResult<Page<Card>>> {
  const { providers, cache } = components
  return fromFirstAvailable(components, (provider) =>
    cache.getOrLoad(
      `${provider}:category:${category}:${page}`,
      () => providers[provider].category(category, page),
      CATALOG_POLICY.listing,
    ),
  )
}

export async function getTitle(
  input: ContentRefInput,
  { providers, providerOrder, cache }: Sources,
): Promise<CatalogResult<Title>> {
  const ref = resolveRef(input, providerOrder)
  if (!ref) return err({ kind: ProviderFailureKind.NotFound })
  const outcome = await cache.getOrLoad(
    `${ref.provider}:title:${ref.key}`,
    () => providers[ref.provider].title(ref.key),
    CATALOG_POLICY.title,
  )
  return outcome.ok ? ok({ provider: ref.provider, value: outcome.value }) : outcome
}

async function fromFirstAvailable<T>(
  { providerOrder, logger }: Sources,
  load: (provider: Provider) => Promise<ProviderOutcome<T>>,
): Promise<CatalogResult<T>> {
  const failures: ProviderFailure[] = []
  for (const provider of providerOrder) {
    const outcome = await load(provider)
    if (outcome.ok) return ok({ provider, value: outcome.value })
    failures.push(outcome.error)
    logger({ level: 'warn', msg: 'provider did not answer, trying the next one', provider, ...outcome.error })
  }
  return err(worstFailure(failures))
}
