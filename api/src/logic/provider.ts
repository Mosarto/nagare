import type { ContentRef, ContentRefInput } from '../models/content'
import { type Provider, type ProviderFailure, ProviderFailureKind } from '../models/provider'

export function resolveRef(input: ContentRefInput, enabled: readonly Provider[]): ContentRef | null {
  const provider = enabled.find((name) => name === input.provider)
  return provider ? { provider, key: input.key } : null
}

export function worstFailure(failures: readonly ProviderFailure[]): ProviderFailure {
  let unavailable: Extract<ProviderFailure, { kind: typeof ProviderFailureKind.Unavailable }> | null = null
  let failed: ProviderFailure | null = null
  for (const failure of failures) {
    if (failure.kind === ProviderFailureKind.Unavailable) {
      if (!unavailable || failure.retryAfterSec < unavailable.retryAfterSec) unavailable = failure
    } else if (failure.kind === ProviderFailureKind.Failed) failed ??= failure
  }
  return unavailable ?? failed ?? { kind: ProviderFailureKind.NotFound }
}
