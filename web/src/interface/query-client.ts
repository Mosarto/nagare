import { QueryClient } from '@tanstack/react-query'
import { FailureKind } from '../models/failure'
import { asFailure } from './failure'

export const STALE = { listing: 60_000, title: 300_000, session: Number.POSITIVE_INFINITY } as const
const DAY_MS = 24 * 60 * 60 * 1000
const MAX_RETRY_WAIT_MS = 30_000
const DEFAULT_RETRY_WAIT_MS = 5_000

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: STALE.listing,
        gcTime: DAY_MS,
        networkMode: 'offlineFirst',
        refetchOnWindowFocus: false,
        retry: (count, error) => count < 1 && asFailure(error).kind === FailureKind.Unavailable,
        retryDelay: (_attempt, error) =>
          Math.min(
            MAX_RETRY_WAIT_MS,
            (asFailure(error).retryAfterSec ?? DEFAULT_RETRY_WAIT_MS / 1000) * 1000,
          ),
      },
    },
  })
}
