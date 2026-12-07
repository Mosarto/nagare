import type { Components } from '../components'
import { pingDatabase } from '../db/client'
import type { Readiness } from '../models/health'
import type { Provider, ProviderHealth } from '../models/provider'

export function getReadiness({
  db,
  providers,
  providerOrder,
  cache,
}: Pick<Components, 'db' | 'providers' | 'providerOrder' | 'cache'>): Readiness {
  const health = {} as Record<Provider, ProviderHealth>
  for (const provider of providerOrder) health[provider] = providers[provider].health()
  return { database: pingDatabase(db), providers: health, cache: cache.stats() }
}
