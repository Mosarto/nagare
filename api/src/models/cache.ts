import type { ProviderOutcome } from './provider'

export interface CachePolicy {
  ttlMs: number
  staleMs: number
}

export interface CacheStats {
  size: number
  hits: number
  misses: number
  stale: number
  coalesced: number
}

export interface Cache {
  getOrLoad<T>(
    key: string,
    loader: () => Promise<ProviderOutcome<T>>,
    policy: CachePolicy,
  ): Promise<ProviderOutcome<T>>
  delete(key: string): void
  stats(): CacheStats
}

const MIN = 60_000

export const CATALOG_POLICY = {
  home: { ttlMs: 5 * MIN, staleMs: 60 * MIN },
  search: { ttlMs: 30 * MIN, staleMs: 6 * 60 * MIN },
  listing: { ttlMs: 15 * MIN, staleMs: 6 * 60 * MIN },
  title: { ttlMs: 15 * MIN, staleMs: 24 * 60 * MIN },
} as const satisfies Record<string, CachePolicy>

export const VIDEO_POLICY: CachePolicy = { ttlMs: 60 * MIN, staleMs: 5 * 60 * MIN }
