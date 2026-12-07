export interface ProviderHealthContract {
  state: string
  active: number
  queued: number
  retryAfterSec: number
}

export interface ReadinessContract {
  status: 'ready' | 'not_ready'
  database: 'ok' | 'down'
  providers: Record<string, ProviderHealthContract>
  cache: { size: number; hits: number; misses: number; stale: number; coalesced: number }
}
