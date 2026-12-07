import { describe, expect, test } from 'bun:test'
import {
  blockPrefetch,
  canPrefetch,
  finishPrefetch,
  IDLE_PREFETCH,
  isFresh,
  PREFETCH_MAX_PER_MINUTE,
  startPrefetch,
} from '../../src/logic/prefetch'

describe('prefetch limiter', () => {
  test('allows one in flight at a time', () => {
    const running = startPrefetch(IDLE_PREFETCH, 0)
    expect(canPrefetch(running, 1)).toBe(false)
    expect(canPrefetch(finishPrefetch(running), 1)).toBe(true)
  })
  test('caps the starts inside a minute and frees them as the window slides', () => {
    let state = IDLE_PREFETCH
    for (let index = 0; index < PREFETCH_MAX_PER_MINUTE; index += 1)
      state = finishPrefetch(startPrefetch(state, index * 1000))
    expect(canPrefetch(state, 30_000)).toBe(false)
    expect(canPrefetch(state, 60_500)).toBe(true)
  })
  test('stays blocked after a refusal until the wait is over', () => {
    const state = blockPrefetch(IDLE_PREFETCH, 1000, 5000)
    expect(canPrefetch(state, 5999)).toBe(false)
    expect(canPrefetch(state, 6000)).toBe(true)
  })
  test('a finish with nothing in flight stays at zero', () => {
    expect(finishPrefetch(IDLE_PREFETCH).inFlight).toBe(0)
  })
  test('knows a fresh query', () => {
    expect(isFresh(1000, 2000, 5000)).toBe(true)
    expect(isFresh(1000, 7000, 5000)).toBe(false)
    expect(isFresh(0, 10, 5000)).toBe(false)
  })
})
