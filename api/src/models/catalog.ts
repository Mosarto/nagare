import type { Sourced } from './content'
import type { Either } from './either'
import type { ProviderFailure } from './provider'

export const CatalogFailureKind = { InvalidQuery: 'invalid-query' } as const

export type CatalogFailure = ProviderFailure | { kind: typeof CatalogFailureKind.InvalidQuery }

export type CatalogResult<T> = Either<CatalogFailure, Sourced<T>>
