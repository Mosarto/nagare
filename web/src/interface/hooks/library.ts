import { skipToken, useQueries } from '@tanstack/react-query'
import { useMemo } from 'react'
import { buildContinueCards, type KnownTitles, seriesToKnow } from '../../controllers/library'
import type { Title } from '../../models/content'
import { useTracking } from './tracking'

const MAX_KNOWN = 40

export function useKnownTitles(ids: readonly string[]): KnownTitles {
  const wanted = ids.slice(0, MAX_KNOWN)
  const results = useQueries({
    queries: wanted.map((id) => ({
      queryKey: ['content', 'title', id],
      queryFn: skipToken,
      staleTime: Number.POSITIVE_INFINITY,
    })),
  })
  const signature = results.map((result) => result.dataUpdatedAt).join(',')
  // biome-ignore lint/correctness/useExhaustiveDependencies: the signature stands for the data
  return useMemo(() => {
    const known: Record<string, Title | undefined> = {}
    wanted.forEach((id, index) => {
      known[id] = results[index]?.data as Title | undefined
    })
    return known
  }, [wanted.join('|'), signature])
}

export function useLibraryTitles() {
  const tracking = useTracking()
  return { tracking, titles: useKnownTitles(seriesToKnow(tracking)) }
}

export function useContinueCards() {
  const { tracking, titles } = useLibraryTitles()
  return useMemo(() => buildContinueCards(tracking, titles), [tracking, titles])
}
