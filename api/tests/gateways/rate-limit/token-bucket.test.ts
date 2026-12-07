import { expect, test } from 'bun:test'
import { TokenBucketLimiter } from '../../../src/gateways/rate-limit/token-bucket'
import { TestClock } from '../../support/harness'

const policy = { capacity: 3, windowMs: 3000 }

test('allows the burst and refuses the excess with Retry-After', () => {
  const limiter = new TokenBucketLimiter(new TestClock())
  const results = [1, 2, 3, 4].map(() => limiter.take('ip', policy))
  expect(results.map((r) => r.allowed)).toEqual([true, true, true, false])
  expect(results[2]).toMatchObject({ limit: 3, remaining: 0, resetSec: 3 })
  expect(results[3]).toMatchObject({ allowed: false, retryAfterSec: 1 })
})

test('refills over time, never above capacity', () => {
  const clock = new TestClock()
  const limiter = new TokenBucketLimiter(clock)
  for (let i = 0; i < 3; i++) limiter.take('ip', policy)
  clock.advance(1000)
  expect(limiter.take('ip', policy).allowed).toBe(true)
  clock.advance(60_000)
  expect(limiter.take('ip', policy).remaining).toBe(2)
})

test('keys are independent', () => {
  const limiter = new TokenBucketLimiter(new TestClock())
  for (let i = 0; i < 3; i++) limiter.take('a', policy)
  expect(limiter.take('a', policy).allowed).toBe(false)
  expect(limiter.take('b', policy).allowed).toBe(true)
})

test('the cap on keys in memory evicts the oldest one', () => {
  const limiter = new TokenBucketLimiter(new TestClock(), 2)
  for (let i = 0; i < 3; i++) limiter.take('a', policy)
  limiter.take('b', policy)
  limiter.take('c', policy)
  expect(limiter.take('a', policy).remaining).toBe(2)
})

test('a clock going back in time does not empty the bucket', () => {
  const clock = new TestClock()
  const limiter = new TokenBucketLimiter(clock)
  limiter.take('ip', policy)
  clock.advance(-60_000)
  expect(limiter.take('ip', policy)).toMatchObject({ allowed: true, remaining: 1 })
})
