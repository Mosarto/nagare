import { useEffect, useState } from 'react'
import { checkSearchInput, SearchStatus, SUGGEST_MAX } from '../../../controllers/search'
import type { Failure } from '../../../models/failure'
import { asFailure } from '../../failure'
import { useSearchResult } from '../../hooks/content'

const DEBOUNCE_MS = 350

export function useSuggestions(raw: string, enabled: boolean) {
  const typed = checkSearchInput(raw)
  const wanted = typed.status === SearchStatus.Ready ? typed.text : ''
  const [committed, setCommitted] = useState('')
  const query = useSearchResult(committed)
  const busy = query.isFetching

  useEffect(() => {
    if (!enabled || wanted === committed || busy) return
    const timer = setTimeout(() => setCommitted(wanted), DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [enabled, wanted, committed, busy])

  const phase = query.data ? 'success' : query.isError ? 'error' : 'pending'
  const failure: Failure | null = query.isError ? asFailure(query.error) : null
  return {
    typed,
    phase,
    failure,
    items: query.data?.items.slice(0, SUGGEST_MAX) ?? [],
    retry: () => void query.refetch(),
  } as const
}
