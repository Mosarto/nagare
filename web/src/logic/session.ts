export const RENEW_MARGIN_MS = 60_000
export const RENEW_MIN_MS = 5_000

export function renewalDelayMs(expiresAt: number | null, now: number): number | null {
  if (expiresAt === null) return null
  return Math.max(RENEW_MIN_MS, expiresAt - RENEW_MARGIN_MS - now)
}

export const isRenewalDue = (expiresAt: number | null, now: number): boolean =>
  expiresAt !== null && expiresAt - RENEW_MARGIN_MS <= now
