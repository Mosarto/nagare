import { describe, expect, mock, test } from 'bun:test'
import { MemoryCache } from '../../../src/gateways/cache/memory'
import { err, ok } from '../../../src/models/either'
import { type ProviderFailure, ProviderFailureKind, type ProviderOutcome } from '../../../src/models/provider'
import { TestClock } from '../../support/harness'

const policy = { ttlMs: 1000, staleMs: 5000 }
const value = (v: string) => async (): Promise<ProviderOutcome<string>> => ok(v)
const down: ProviderFailure = { kind: ProviderFailureKind.Unavailable, retryAfterSec: 5, reason: 'fora' }
const failing = (failure: ProviderFailure) => async (): Promise<ProviderOutcome<string>> => err(failure)

function setup(max = 10) {
  const clock = new TestClock()
  const onFailure = mock((_key: string, _failure: unknown) => {})
  return { clock, onFailure, cache: new MemoryCache(max, clock, onFailure) }
}

describe('MemoryCache', () => {
  test('a hit within the TTL does not call the provider and returns the same object', async () => {
    const { cache } = setup()
    const loader = mock(value('v1'))
    const first = await cache.getOrLoad('k', loader, policy)
    expect(first).toEqual(ok('v1'))
    expect(await cache.getOrLoad('k', loader, policy)).toBe(first)
    expect(loader).toHaveBeenCalledTimes(1)
    expect(cache.stats()).toMatchObject({ size: 1, hits: 1, misses: 1 })
  })

  test('single-flight: simultaneous requests become one call', async () => {
    const { cache } = setup()
    const loader = mock(() => Bun.sleep(5).then(value('v')))
    const all = await Promise.all([1, 2, 3].map(() => cache.getOrLoad('k', loader, policy)))
    expect(all).toEqual([ok('v'), ok('v'), ok('v')])
    expect(loader).toHaveBeenCalledTimes(1)
    expect(cache.stats().coalesced).toBe(2)
  })

  test('stale-while-revalidate: an expired value answers at once and refreshes in the background', async () => {
    const { cache, clock } = setup()
    await cache.getOrLoad('k', value('velho'), policy)
    clock.advance(1500)
    const loader = mock(value('novo'))
    expect(await cache.getOrLoad('k', loader, policy)).toEqual(ok('velho'))
    await Bun.sleep(0)
    expect(loader).toHaveBeenCalledTimes(1)
    expect(await cache.getOrLoad('k', loader, policy)).toEqual(ok('novo'))
    expect(cache.stats().stale).toBe(1)
  })

  test('stale-if-error: the refresh failed (as a value or an exception), keeps serving the old value and reports it', async () => {
    const { cache, clock, onFailure } = setup()
    await cache.getOrLoad('k', value('velho'), policy)
    clock.advance(1500)
    expect(await cache.getOrLoad('k', failing(down), policy)).toEqual(ok('velho'))
    await Bun.sleep(0)
    expect(onFailure).toHaveBeenCalledWith('k', down)
    expect(await cache.getOrLoad('k', value('x'), policy)).toEqual(ok('velho'))

    const boom = new Error('bug')
    const thrown = setup()
    await thrown.cache.getOrLoad('k', value('velho'), policy)
    thrown.clock.advance(1500)
    expect(await thrown.cache.getOrLoad<string>('k', () => Promise.reject(boom), policy)).toEqual(ok('velho'))
    await Bun.sleep(0)
    expect(thrown.onFailure).toHaveBeenCalledWith('k', boom)
  })

  test('after the stale window, loads again and returns the failure', async () => {
    const { cache, clock } = setup()
    await cache.getOrLoad('k', value('velho'), policy)
    clock.advance(7000)
    expect(await cache.getOrLoad('k', failing(down), policy)).toEqual(err(down))
  })

  test('unavailable and unreadable do not enter the cache', async () => {
    const { cache } = setup()
    expect(await cache.getOrLoad('k', failing(down), policy)).toEqual(err(down))
    const failed = { kind: ProviderFailureKind.Failed, reason: 'html mudou' } as const
    expect(await cache.getOrLoad('k', failing(failed), policy)).toEqual(err(failed))
    expect(await cache.getOrLoad('k', value('ok'), policy)).toEqual(ok('ok'))
  })

  test('LRU: evicts the least recently used entry', async () => {
    const { cache } = setup(2)
    await cache.getOrLoad('a', value('1'), policy)
    await cache.getOrLoad('b', value('2'), policy)
    await cache.getOrLoad('a', value('0'), policy)
    await cache.getOrLoad('c', value('3'), policy)
    expect(await cache.getOrLoad('a', value('-1'), policy)).toEqual(ok('1'))
    expect(await cache.getOrLoad('b', value('-2'), policy)).toEqual(ok('-2'))
  })

  test('delete removes the entry', async () => {
    const { cache } = setup()
    await cache.getOrLoad('k', value('v'), policy)
    cache.delete('k')
    expect(await cache.getOrLoad('k', value('novo'), policy)).toEqual(ok('novo'))
  })

  test('the default failure callback does not break', async () => {
    const clock = new TestClock()
    const cache = new MemoryCache(10, clock)
    await cache.getOrLoad('k', value('velho'), policy)
    clock.advance(1500)
    expect(await cache.getOrLoad('k', failing(down), policy)).toEqual(ok('velho'))
    await Bun.sleep(0)
  })

  test('negative cache: not-found repeats for 2 min without asking the provider again', async () => {
    const { cache, clock, onFailure } = setup()
    const gone = { kind: ProviderFailureKind.NotFound } as const
    const loader = mock(failing(gone))
    expect(await cache.getOrLoad('k', loader, policy)).toEqual(err(gone))
    expect(await cache.getOrLoad('k', loader, policy)).toEqual(err(gone))
    expect(loader).toHaveBeenCalledTimes(1)
    clock.advance(2 * 60_000)
    expect(await cache.getOrLoad('k', value('voltou'), policy)).toEqual(ok('voltou'))
    clock.advance(1500)
    await cache.getOrLoad('k', loader, policy)
    await Bun.sleep(0)
    expect(await cache.getOrLoad('k', value('x'), policy)).toEqual(err(gone))
    expect(onFailure).not.toHaveBeenCalled()
  })

  test('a background refresh that failed waits 15 s before trying again', async () => {
    const { cache, clock, onFailure } = setup()
    const long = { ttlMs: 1000, staleMs: 60_000 }
    await cache.getOrLoad('k', value('velho'), long)
    clock.advance(1500)
    const loader = mock(failing(down))
    await cache.getOrLoad('k', loader, long)
    await Bun.sleep(0)
    await cache.getOrLoad('k', loader, long)
    expect(loader).toHaveBeenCalledTimes(1)
    expect(onFailure).toHaveBeenCalledTimes(1)
    clock.advance(15_000)
    expect(await cache.getOrLoad('k', value('novo'), long)).toEqual(ok('velho'))
    await Bun.sleep(0)
    expect(await cache.getOrLoad('k', loader, long)).toEqual(ok('novo'))
  })
})
