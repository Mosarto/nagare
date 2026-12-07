import { type UseQueryResult, useQuery, useQueryClient } from '@tanstack/react-query'
import { getSearchResult } from '../../../controllers/catalog'
import { type ResolvedSeries, resolveSeries } from '../../../controllers/series-resolver'
import type { Title } from '../../../models/content'
import { type Either, err, ok } from '../../../models/either'
import type { Failure } from '../../../models/failure'
import { useComponents } from '../../context'
import { asFailure } from '../../failure'
import { titleQuery, unwrap } from '../../hooks/content'

async function attempt<V>(run: () => Promise<V>): Promise<Either<V, Failure>> {
  try {
    return ok(await run())
  } catch (error) {
    return err(asFailure(error))
  }
}

export const parsedOf = (title: Title | null) =>
  title?.episode
    ? { series: title.episode.series, season: title.episode.season, episode: title.episode.number }
    : null

export function useResolvedSeries(
  episodeId: string,
  title: Title | null,
  enabled: boolean,
  hintName: string | null = null,
): UseQueryResult<ResolvedSeries | null> {
  const components = useComponents()
  const client = useQueryClient()
  return useQuery({
    queryKey: ['series-of', episodeId],
    enabled: enabled && title !== null,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
    queryFn: async () =>
      unwrap(
        await resolveSeries(
          {
            episodeId,
            rawTitle: title?.title ?? null,
            subtitle: title?.subtitle ?? null,
            parsed: parsedOf(title),
            hintName,
            cover: title?.cover ?? null,
          },
          {
            title: (id) => attempt(() => client.fetchQuery(titleQuery(id, components))),
            search: (query) =>
              attempt(async () =>
                client.fetchQuery({
                  queryKey: ['content', 'search', query.toLowerCase()],
                  queryFn: async () => unwrap(await getSearchResult(query, components)),
                  staleTime: 60_000,
                }),
              ),
          },
          components,
        ),
      ),
  })
}
