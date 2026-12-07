import { err, ok } from '../../models/either'
import { ProviderFailureKind, type ProviderOutcome } from '../../models/provider'

export class UpstreamUnavailable extends Error {
  readonly trip: boolean

  constructor(
    message: string,
    readonly retryAfterSec: number,
    options?: ErrorOptions & { trip?: boolean },
  ) {
    super(message, options)
    this.trip = options?.trip ?? false
  }
}

export class UpstreamNotFound extends Error {}

export class UpstreamInvalid extends Error {}

export async function attempt<T>(task: () => Promise<T>): Promise<ProviderOutcome<T>> {
  try {
    return ok(await task())
  } catch (error) {
    if (error instanceof UpstreamNotFound) return err({ kind: ProviderFailureKind.NotFound })
    if (error instanceof UpstreamUnavailable)
      return err({
        kind: ProviderFailureKind.Unavailable,
        retryAfterSec: error.retryAfterSec,
        reason: error.message,
      })
    if (error instanceof UpstreamInvalid)
      return err({ kind: ProviderFailureKind.Failed, reason: error.message })
    throw error
  }
}
