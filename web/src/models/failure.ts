export const FailureKind = {
  NotFound: 'not-found',
  RateLimited: 'rate-limited',
  Unavailable: 'unavailable',
  Offline: 'offline',
  Unauthorized: 'unauthorized',
  Conflict: 'conflict',
  Invalid: 'invalid',
  Unknown: 'unknown',
} as const
export type FailureKind = (typeof FailureKind)[keyof typeof FailureKind]

export interface Failure {
  kind: FailureKind
  status: number | null
  detail: string | null
  retryAfterSec: number | null
  requestId: string | null
}

export function failure(kind: FailureKind, extra: Partial<Omit<Failure, 'kind'>> = {}): Failure {
  return { kind, status: null, detail: null, retryAfterSec: null, requestId: null, ...extra }
}
