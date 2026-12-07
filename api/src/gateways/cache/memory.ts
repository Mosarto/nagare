import type { Cache, CachePolicy, CacheStats } from '../../models/cache'
import type { Clock } from '../../models/clock'
import { ProviderFailureKind, type ProviderOutcome } from '../../models/provider'

interface Entry {
  outcome: ProviderOutcome<unknown>
  freshUntil: number
  staleUntil: number
  retryAt?: number
}

const NEGATIVE_TTL_MS = 2 * 60_000
const RETRY_BACKOFF_MS = 15_000

export class MemoryCache implements Cache {
  private readonly entries = new Map<string, Entry>()
  private readonly inflight = new Map<string, Promise<ProviderOutcome<unknown>>>()
  private counters = { hits: 0, misses: 0, stale: 0, coalesced: 0 }

  constructor(
    private readonly maxEntries: number,
    private readonly clock: Clock,
    private readonly onRefreshFailure: (key: string, failure: unknown) => void = () => {},
  ) {}

  async getOrLoad<T>(
    key: string,
    loader: () => Promise<ProviderOutcome<T>>,
    policy: CachePolicy,
  ): Promise<ProviderOutcome<T>> {
    const entry = this.entries.get(key)
    const now = this.clock.now()
    if (entry && now < entry.freshUntil) {
      this.counters.hits++
      this.touch(key, entry)
      return entry.outcome as ProviderOutcome<T>
    }
    if (entry && now < entry.staleUntil) {
      this.counters.stale++
      this.touch(key, entry)
      if (now >= (entry.retryAt ?? 0)) {
        const backOff = (failure: unknown) => {
          entry.retryAt = this.clock.now() + RETRY_BACKOFF_MS
          this.onRefreshFailure(key, failure)
        }
        this.load(key, loader, policy).then((outcome) => {
          if (!outcome.ok && outcome.error.kind !== ProviderFailureKind.NotFound) backOff(outcome.error)
        }, backOff)
      }
      return entry.outcome as ProviderOutcome<T>
    }
    this.counters.misses++
    return this.load(key, loader, policy)
  }

  delete(key: string): void {
    this.entries.delete(key)
  }

  stats(): CacheStats {
    return { size: this.entries.size, ...this.counters }
  }

  private load<T>(
    key: string,
    loader: () => Promise<ProviderOutcome<T>>,
    policy: CachePolicy,
  ): Promise<ProviderOutcome<T>> {
    const running = this.inflight.get(key)
    if (running) {
      this.counters.coalesced++
      return running as Promise<ProviderOutcome<T>>
    }
    const promise = loader()
      .then((outcome) => {
        const now = this.clock.now()
        if (outcome.ok) {
          const freshUntil = now + policy.ttlMs
          this.store(key, { outcome, freshUntil, staleUntil: freshUntil + policy.staleMs })
        } else if (outcome.error.kind === ProviderFailureKind.NotFound) {
          const until = now + NEGATIVE_TTL_MS
          this.store(key, { outcome, freshUntil: until, staleUntil: until })
        }
        return outcome
      })
      .finally(() => this.inflight.delete(key))
    this.inflight.set(key, promise)
    return promise
  }

  private store(key: string, entry: Entry): void {
    this.entries.delete(key)
    this.entries.set(key, entry)
    if (this.entries.size > this.maxEntries) {
      this.entries.delete(this.entries.keys().next().value as string)
    }
  }

  private touch(key: string, entry: Entry): void {
    this.entries.delete(key)
    this.entries.set(key, entry)
  }
}
