import type { ReadinessContract } from '../contract/out/health'
import type { Readiness } from '../models/health'

export function readinessToContract(readiness: Readiness): ReadinessContract {
  return {
    status: readiness.database ? 'ready' : 'not_ready',
    database: readiness.database ? 'ok' : 'down',
    providers: Object.fromEntries(
      Object.entries(readiness.providers).map(([provider, health]) => [
        provider,
        {
          state: health.state,
          active: health.active,
          queued: health.queued,
          retryAfterSec: health.retryAfterSec,
        },
      ]),
    ),
    cache: {
      size: readiness.cache.size,
      hits: readiness.cache.hits,
      misses: readiness.cache.misses,
      stale: readiness.cache.stale,
      coalesced: readiness.cache.coalesced,
    },
  }
}
