import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { asFailure } from '../../failure'
import { ProblemState } from './problem-state'

export function QueryBoundary<T>({
  query,
  loading,
  heading,
  children,
}: {
  query: UseQueryResult<T>
  loading: ReactNode
  heading?: 'h1' | 'h2'
  children: (data: T) => ReactNode
}) {
  if (query.data !== undefined) return <>{children(query.data)}</>
  if (query.isError)
    return (
      <ProblemState failure={asFailure(query.error)} onRetry={() => void query.refetch()} heading={heading} />
    )
  return <>{loading}</>
}
