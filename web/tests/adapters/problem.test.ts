import { describe, expect, test } from 'bun:test'
import { problemToFailure, retryAfterToSeconds, statusToKind } from '../../src/adapters/problem'
import { FailureKind } from '../../src/models/failure'

const NOW = Date.parse('2026-12-06T12:00:00Z')

describe('retry-after', () => {
  test('delta seconds are read as they are', () => {
    expect(retryAfterToSeconds('30', NOW)).toBe(30)
    expect(retryAfterToSeconds(' 0 ', NOW)).toBe(0)
  })

  test('an HTTP date becomes the seconds left, rounded up', () => {
    expect(retryAfterToSeconds('Sun, 06 Dec 2026 12:00:10 GMT', NOW)).toBe(10)
    expect(retryAfterToSeconds('Sun, 06 Dec 2026 11:00:00 GMT', NOW)).toBe(0)
  })

  test('a missing or unreadable header is null and huge waits are capped', () => {
    expect(retryAfterToSeconds(null, NOW)).toBeNull()
    expect(retryAfterToSeconds('soon', NOW)).toBeNull()
    expect(retryAfterToSeconds('999999', NOW)).toBe(3600)
  })
})

describe('failure mapping', () => {
  test.each([
    [400, FailureKind.Invalid],
    [401, FailureKind.Unauthorized],
    [404, FailureKind.NotFound],
    [409, FailureKind.Conflict],
    [429, FailureKind.RateLimited],
    [502, FailureKind.Unavailable],
    [503, FailureKind.Unavailable],
    [504, FailureKind.Unavailable],
    [500, FailureKind.Unknown],
    [418, FailureKind.Unknown],
  ])('status %p is %p', (status, kind) => {
    expect(statusToKind(status)).toBe(kind)
  })

  test('the problem body wins over the response status and carries the request id', () => {
    const problem = {
      type: 't',
      title: 'x',
      status: 429,
      detail: 'slow down',
      instance: '/v1/home',
      requestId: 'r9',
    }
    expect(problemToFailure(problem, 500, '12', NOW)).toEqual({
      kind: FailureKind.RateLimited,
      status: 429,
      detail: 'slow down',
      retryAfterSec: 12,
      requestId: 'r9',
    })
  })

  test('without a problem body the response status decides', () => {
    expect(problemToFailure(null, 503, null, NOW)).toEqual({
      kind: FailureKind.Unavailable,
      status: 503,
      detail: null,
      retryAfterSec: null,
      requestId: null,
    })
  })
})
