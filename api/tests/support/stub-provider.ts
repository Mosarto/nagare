import { err } from '../../src/models/either'
import { CircuitState, type ContentProvider, ProviderFailureKind } from '../../src/models/provider'

const notFound = async () => err({ kind: ProviderFailureKind.NotFound })

export const stubProvider = (overrides: Partial<ContentProvider> = {}): ContentProvider => ({
  home: notFound,
  search: notFound,
  catalog: notFound,
  category: notFound,
  title: notFound,
  video: notFound,
  health: () => ({ state: CircuitState.Closed, active: 0, queued: 0, retryAfterSec: 0 }),
  ...overrides,
})
