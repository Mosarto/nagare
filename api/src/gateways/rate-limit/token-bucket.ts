import type { Clock } from '../../models/clock'

export interface BucketPolicy {
  capacity: number
  windowMs: number
}

export interface RateDecision {
  allowed: boolean
  limit: number
  remaining: number
  resetSec: number
  retryAfterSec: number
}

interface Bucket {
  tokens: number
  updatedAt: number
}

export class TokenBucketLimiter {
  private readonly buckets = new Map<string, Bucket>()

  constructor(
    private readonly clock: Clock,
    private readonly maxKeys = 100_000,
  ) {}

  take(key: string, policy: BucketPolicy): RateDecision {
    const now = this.clock.now()
    const ratePerMs = policy.capacity / policy.windowMs
    const previous = this.buckets.get(key)
    const tokens = previous
      ? Math.min(policy.capacity, previous.tokens + Math.max(0, now - previous.updatedAt) * ratePerMs)
      : policy.capacity
    const allowed = tokens >= 1
    const left = allowed ? tokens - 1 : tokens

    this.buckets.delete(key)
    this.buckets.set(key, { tokens: left, updatedAt: now })
    if (this.buckets.size > this.maxKeys) this.buckets.delete(this.buckets.keys().next().value as string)

    return {
      allowed,
      limit: policy.capacity,
      remaining: Math.floor(left),
      resetSec: Math.ceil((policy.capacity - left) / ratePerMs / 1000),
      retryAfterSec: allowed ? 0 : Math.max(1, Math.ceil((1 - left) / ratePerMs / 1000)),
    }
  }
}
