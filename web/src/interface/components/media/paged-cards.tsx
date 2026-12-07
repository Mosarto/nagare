import type { UseQueryResult } from '@tanstack/react-query'
import { useRef } from 'react'
import type { Page } from '../../../models/content'
import { asFailure } from '../../failure'
import { EmptyState } from '../states/empty-state'
import { ProblemState } from '../states/problem-state'
import { Pagination } from '../ui/pagination'
import { GridSkeleton } from '../ui/skeleton'
import { CardGrid } from './grid'

export const PAGE_SIZE = 40

interface PagedCardsProps {
  query: UseQueryResult<Page>
  page: number
  scope: string
  onPage: (page: number) => void
  empty: string
  omitSubtitle?: string | null
}

export function PagedCards({ query, page, scope, onPage, empty, omitSubtitle }: PagedCardsProps) {
  const last = useRef<{ scope: string; data: Page } | null>(null)
  if (query.data) last.current = { scope, data: query.data }
  const shown = query.data ?? (last.current?.scope === scope ? last.current.data : undefined)

  if (!shown) {
    if (query.isError)
      return (
        <ProblemState failure={asFailure(query.error)} onRetry={() => void query.refetch()} heading="h2" />
      )
    return <GridSkeleton count={PAGE_SIZE} />
  }
  if (shown.items.length === 0) return <EmptyState title={empty} />

  const stale = query.data === undefined
  return (
    <div aria-busy={stale} style={stale ? { opacity: 0.55, transition: 'opacity 0.2s' } : undefined}>
      <CardGrid cards={shown.items} omitSubtitle={omitSubtitle} />
      <Pagination page={stale ? page : shown.page} lastPage={shown.lastPage} onChange={onPage} />
    </div>
  )
}
