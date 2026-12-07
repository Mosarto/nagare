import { type Failure, FailureKind, failure } from '../models/failure'

export class FailureError extends Error {
  readonly failure: Failure

  constructor(value: Failure) {
    super(value.detail ?? value.kind)
    this.failure = value
  }
}

export const asFailure = (error: unknown): Failure =>
  error instanceof FailureError ? error.failure : failure(FailureKind.Unknown)
