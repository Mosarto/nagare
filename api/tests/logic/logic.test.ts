import { describe, expect, test } from 'bun:test'
import { isAcceptablePassword, isExpired, normalizeEmail } from '../../src/logic/auth'
import { normalizeQuery } from '../../src/logic/catalog'
import { isLinkStale, isPlayable } from '../../src/logic/player'
import { resolveRef, worstFailure } from '../../src/logic/provider'
import type { Provider, ProviderFailure } from '../../src/models/provider'

describe('provider', () => {
  const unavailable = (retryAfterSec: number): ProviderFailure => ({
    kind: 'unavailable',
    retryAfterSec,
    reason: `volta em ${retryAfterSec}`,
  })
  const failed: ProviderFailure = { kind: 'failed', reason: 'html mudou' }
  const notFound: ProviderFailure = { kind: 'not-found' }

  test('resolveRef only accepts a provider enabled in this instance', () => {
    expect(resolveRef({ provider: 'demo', key: 'k' }, ['demo'])).toEqual({ provider: 'demo', key: 'k' })
    expect(resolveRef({ provider: 'outro', key: 'k' }, ['demo'])).toBeNull()
    expect(resolveRef({ provider: 'demo', key: 'k' }, [])).toBeNull()
  })

  test('worstFailure: unavailable (shortest wait) > unreadable > not found', () => {
    expect(worstFailure([notFound, failed, unavailable(60), unavailable(7)])).toEqual(unavailable(7))
    expect(worstFailure([notFound, failed, { kind: 'failed', reason: 'outro' }])).toEqual(failed)
    expect(worstFailure([notFound, notFound])).toEqual(notFound)
    expect(worstFailure([])).toEqual(notFound)
  })

  test('the order of the providers does not change the choice', () => {
    const order = ['a', 'b'] as unknown as Provider[]
    expect(resolveRef({ provider: 'b', key: 'k' }, order)).toEqual({ provider: 'b', key: 'k' } as never)
  })
})

describe('catalog', () => {
  test('normalizeQuery: trims, collapses spaces, lowercases; 2 to 100 characters', () => {
    expect(normalizeQuery('  Tide   CALLER ')).toBe('tide caller')
    expect(normalizeQuery(' a ')).toBeNull()
    expect(normalizeQuery('a'.repeat(101))).toBeNull()
  })
})

describe('player', () => {
  test('200, 206 and 416 are video responses; the rest are not', () => {
    expect([200, 206, 416, 403, 404, 500].map(isPlayable)).toEqual([true, true, true, false, false, false])
  })

  test('a link is only "stale" 30 s after it was resolved', () => {
    const resolved = { source: { kind: 'iframe' as const, url: 'u' }, resolvedAt: 1000 }
    expect(isLinkStale(resolved, 1000 + 29_999)).toBe(false)
    expect(isLinkStale(resolved, 1000 + 30_001)).toBe(true)
  })
})

describe('auth', () => {
  test('normalizeEmail', () => {
    expect(normalizeEmail('  Ana@Example.COM ')).toBe('ana@example.com')
    expect(normalizeEmail('sem-arroba')).toBeNull()
    expect(normalizeEmail(`${'a'.repeat(250)}@b.co`)).toBeNull()
  })

  test('password of 8 to 128 characters', () => {
    expect(['1234567', '12345678', 'a'.repeat(128), 'a'.repeat(129)].map(isAcceptablePassword)).toEqual([
      false,
      true,
      true,
      false,
    ])
  })

  test('a refresh token expires at the exact instant', () => {
    const token = { hash: 'h', userId: 'u', familyId: 'f', expiresAt: 100, revoked: false }
    expect(isExpired(token, 99)).toBe(false)
    expect(isExpired(token, 100)).toBe(true)
  })
})
