import type { ProblemContract } from '../contract/in/problem'
import { type Failure, FailureKind, failure } from '../models/failure'

const MAX_RETRY_SEC = 3600

export function retryAfterToSeconds(header: string | null, nowMs: number): number | null {
  if (!header) return null
  const text = header.trim()
  const seconds = /^\d+$/.test(text) ? Number(text) : (Date.parse(text) - nowMs) / 1000
  if (!Number.isFinite(seconds)) return null
  return Math.min(MAX_RETRY_SEC, Math.max(0, Math.ceil(seconds)))
}

export function statusToKind(status: number): FailureKind {
  if (status === 400) return FailureKind.Invalid
  if (status === 401) return FailureKind.Unauthorized
  if (status === 404) return FailureKind.NotFound
  if (status === 409) return FailureKind.Conflict
  if (status === 429) return FailureKind.RateLimited
  if (status === 502 || status === 503 || status === 504) return FailureKind.Unavailable
  return FailureKind.Unknown
}

export const problemToFailure = (
  problem: ProblemContract | null,
  status: number,
  retryAfterHeader: string | null,
  nowMs: number,
): Failure =>
  failure(statusToKind(problem?.status ?? status), {
    status: problem?.status ?? status,
    detail: problem?.detail ?? null,
    requestId: problem?.requestId ?? null,
    retryAfterSec: retryAfterToSeconds(retryAfterHeader, nowMs),
  })
