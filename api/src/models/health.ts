import type { CacheStats } from './cache'
import type { Provider, ProviderHealth } from './provider'

export interface Readiness {
  database: boolean
  providers: Record<Provider, ProviderHealth>
  cache: CacheStats
}
