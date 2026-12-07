import type { Card, CatalogKind, Home, Page, SearchHit, Title } from './content'
import type { Either } from './either'
import type { VideoSource } from './player'

export const Provider = { Demo: 'demo' } as const
export type Provider = (typeof Provider)[keyof typeof Provider]

export const ProviderFailureKind = {
  NotFound: 'not-found',
  Unavailable: 'unavailable',
  Failed: 'failed',
} as const
export type ProviderFailureKind = (typeof ProviderFailureKind)[keyof typeof ProviderFailureKind]

export type ProviderFailure =
  | { kind: typeof ProviderFailureKind.NotFound }
  | { kind: typeof ProviderFailureKind.Unavailable; retryAfterSec: number; reason: string }
  | { kind: typeof ProviderFailureKind.Failed; reason: string }

export type ProviderOutcome<T> = Either<ProviderFailure, T>

export const CircuitState = { Closed: 'closed', Open: 'open', HalfOpen: 'half-open' } as const
export type CircuitState = (typeof CircuitState)[keyof typeof CircuitState]

export interface ProviderHealth {
  state: CircuitState
  active: number
  queued: number
  retryAfterSec: number
}

export interface ContentProvider {
  home(): Promise<ProviderOutcome<Home>>
  search(query: string): Promise<ProviderOutcome<SearchHit[]>>
  catalog(kind: CatalogKind, page: number): Promise<ProviderOutcome<Page<Card>>>
  category(category: string, page: number): Promise<ProviderOutcome<Page<Card>>>
  title(key: string): Promise<ProviderOutcome<Title>>
  video(key: string): Promise<ProviderOutcome<VideoSource>>
  health(): ProviderHealth
}

export type ContentProviders = Readonly<Record<Provider, ContentProvider>>
