import type { Either } from '../../models/either'
import { type ProviderFailure, ProviderFailureKind } from '../../models/provider'

export class Problem extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    detail: string,
    readonly retryAfterSec?: number,
    readonly reason?: string,
  ) {
    super(detail)
  }
}

export function providerProblem(failure: ProviderFailure): Problem {
  switch (failure.kind) {
    case ProviderFailureKind.NotFound:
      return new Problem(404, 'not_found', 'content not found')
    case ProviderFailureKind.Unavailable:
      return new Problem(
        503,
        'upstream_unavailable',
        'no provider can answer right now',
        failure.retryAfterSec,
        failure.reason,
      )
    case ProviderFailureKind.Failed:
      return new Problem(
        502,
        'upstream_error',
        'the provider answered something unexpected',
        undefined,
        failure.reason,
      )
  }
}

export function valueOrThrow<L, R>(result: Either<L, R>, toProblem: (failure: L) => Problem): R {
  if (result.ok) return result.value
  throw toProblem(result.error)
}
