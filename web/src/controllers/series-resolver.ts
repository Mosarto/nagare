import type { Components } from '../components'
import { type ParsedEpisodeTitle, parseEpisodeTitle, usableName } from '../logic/episode-heading'
import {
  candidateNames,
  containsEpisode,
  displayName,
  matchingSeries,
  rememberSeries,
  sanitizeSeriesMap,
  seriesKey,
} from '../logic/series-resolver'
import type { SearchResult, Title } from '../models/content'
import { type Either, ok } from '../models/either'
import type { Failure } from '../models/failure'
import type { Outcome } from '../models/ports'

export interface ResolverDeps {
  title: (id: string) => Outcome<Title>
  search: (query: string) => Outcome<SearchResult>
}

export interface ResolvedSeries {
  id: string
  name: string | null
}

export interface EpisodeOrigin {
  episodeId: string
  rawTitle: string | null
  subtitle: string | null
  parsed?: ParsedEpisodeTitle | null
  hintName?: string | null
  cover?: string | null
}

export async function resolveSeries(
  origin: EpisodeOrigin,
  deps: ResolverDeps,
  components: Pick<Components, 'storage'>,
): Promise<Either<ResolvedSeries | null, Failure>> {
  const names = candidateNames({
    hint: origin.hintName,
    parsed: (origin.parsed ?? parseEpisodeTitle(usableName(origin.rawTitle)))?.series,
    subtitle: origin.subtitle,
    cover: origin.cover,
  })
  const confirm = async (id: string): Promise<Either<boolean, Failure>> => {
    const loaded = await deps.title(id)
    return loaded.ok ? ok(containsEpisode(loaded.value, origin.episodeId)) : loaded
  }
  for (const name of names) {
    const map = sanitizeSeriesMap(components.storage.read('seriesMap'))
    const cached = map[seriesKey(name)]
    if (cached) {
      const known = await confirm(cached)
      if (known.ok && known.value) return ok({ id: cached, name: displayName(name) })
    }
    const found = await deps.search(name)
    if (!found.ok) return found
    for (const hit of matchingSeries(name, found.value.items)) {
      if (hit.id === cached) continue
      const checked = await confirm(hit.id)
      if (!checked.ok) return checked
      if (checked.value) {
        components.storage.write('seriesMap', rememberSeries(map, name, hit.id))
        return ok({ id: hit.id, name: usableName(hit.name) })
      }
    }
  }
  return ok(null)
}
