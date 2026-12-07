import { type UseQueryResult, useQuery } from '@tanstack/react-query'
import { getTitle } from '../../../controllers/catalog'
import type { Title } from '../../../models/content'
import { useComponents } from '../../context'
import { unwrap } from '../../hooks/content'
import { STALE } from '../../query-client'

export function useSeries(id: string | null): UseQueryResult<Title> {
  const components = useComponents()
  return useQuery({
    queryKey: ['content', 'title', id],
    queryFn: async () => unwrap(await getTitle(id as string, components)),
    enabled: id !== null,
    staleTime: STALE.title,
  })
}
