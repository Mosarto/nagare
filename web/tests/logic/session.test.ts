import { describe, expect, test } from 'bun:test'
import { isRenewalDue, RENEW_MARGIN_MS, RENEW_MIN_MS, renewalDelayMs } from '../../src/logic/session'

describe('session renewal timing', () => {
  test('an unknown expiry schedules nothing', () => {
    expect(renewalDelayMs(null, 1000)).toBeNull()
    expect(isRenewalDue(null, 1000)).toBe(false)
  })

  test('the renewal is planned one margin before the token expires', () => {
    expect(renewalDelayMs(1_000_000, 100_000)).toBe(1_000_000 - RENEW_MARGIN_MS - 100_000)
  })

  test('a token that is already inside the margin is renewed as soon as the minimum allows', () => {
    expect(renewalDelayMs(150_000, 100_000)).toBe(RENEW_MIN_MS)
  })

  test('a renewal is due from the margin onwards', () => {
    expect(isRenewalDue(1_000_000, 1_000_000 - RENEW_MARGIN_MS - 1)).toBe(false)
    expect(isRenewalDue(1_000_000, 1_000_000 - RENEW_MARGIN_MS)).toBe(true)
    expect(isRenewalDue(1_000_000, 2_000_000)).toBe(true)
  })
})
