export const DemoKind = { Series: 'series', Movie: 'movie', Episode: 'episode' } as const
export type DemoKind = (typeof DemoKind)[keyof typeof DemoKind]

export interface DemoArtContract {
  hue: number
  initial: string
}

export interface DemoGenreContract {
  slug: string
  name: string
}

export interface DemoEntryContract {
  slug: string
  name: string
  kind: DemoKind
  year: number | null
  score: number | null
  genres: DemoGenreContract[]
  art: DemoArtContract | null
}

export interface DemoHomeContract {
  featured: DemoEntryContract[]
  shelves: Array<{ heading: string; entries: DemoEntryContract[] }>
}

export interface DemoListingContract {
  page: number
  pageCount: number
  entries: DemoEntryContract[]
}

export interface DemoSearchContract {
  results: DemoEntryContract[]
}

export interface DemoEpisodeContract {
  slug: string
  number: number
  name: string
}

export interface DemoSeasonContract {
  number: number
  episodes: DemoEpisodeContract[]
}

export interface DemoTitleContract {
  entry: DemoEntryContract
  series: string | null
  tagline: string | null
  synopsis: string | null
  seasons: DemoSeasonContract[]
  players: Array<{ id: string; label: string }>
}

export interface DemoPlayerContract {
  embed: string
}

type Json = Record<string, unknown>

const KINDS: readonly string[] = Object.values(DemoKind)

const record = (value: unknown): Json | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : null

const text = (value: unknown): string | null => (typeof value === 'string' && value.trim() ? value : null)

const number = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])

const read = (body: string): Json | null => {
  try {
    return record(JSON.parse(body))
  } catch {
    return null
  }
}

function parseArt(value: unknown): DemoArtContract | null {
  const art = record(value)
  const hue = number(art?.hue)
  const initial = /^\p{L}/u.exec(text(art?.initial) ?? '')?.[0]
  return hue === null || !initial ? null : { hue, initial }
}

function parseEntry(value: unknown): DemoEntryContract | null {
  const raw = record(value)
  const slug = text(raw?.slug)
  const name = text(raw?.name)
  const kind = text(raw?.kind)
  if (!raw || !slug || !name || !kind || !KINDS.includes(kind)) return null
  return {
    slug,
    name,
    kind: kind as DemoKind,
    year: number(raw.year),
    score: number(raw.score),
    genres: list(raw.genres).flatMap((item) => {
      const genre = record(item)
      const genreSlug = text(genre?.slug)
      const genreName = text(genre?.name)
      return genreSlug && genreName ? [{ slug: genreSlug, name: genreName }] : []
    }),
    art: parseArt(raw.art),
  }
}

const parseEntries = (value: unknown): DemoEntryContract[] =>
  list(value).flatMap((item) => parseEntry(item) ?? [])

export function parseDemoHome(body: string): DemoHomeContract | null {
  const raw = read(body)
  if (!raw) return null
  return {
    featured: parseEntries(raw.featured),
    shelves: list(raw.shelves).flatMap((item) => {
      const shelf = record(item)
      const heading = text(shelf?.heading)
      return heading ? [{ heading, entries: parseEntries(shelf?.entries) }] : []
    }),
  }
}

export function parseDemoListing(body: string): DemoListingContract | null {
  const raw = read(body)
  const page = number(raw?.page)
  const pageCount = number(raw?.pageCount)
  if (!raw || page === null || pageCount === null) return null
  return { page, pageCount, entries: parseEntries(raw.entries) }
}

export function parseDemoSearch(body: string): DemoSearchContract | null {
  const raw = read(body)
  return raw ? { results: parseEntries(raw.results) } : null
}

export function parseDemoTitle(body: string): DemoTitleContract | null {
  const raw = read(body)
  const entry = parseEntry(raw?.entry)
  if (!raw || !entry) return null
  return {
    entry,
    series: text(raw.series),
    tagline: text(raw.tagline),
    synopsis: text(raw.synopsis),
    seasons: list(raw.seasons).flatMap((item) => {
      const season = record(item)
      const seasonNumber = number(season?.number)
      if (seasonNumber === null) return []
      return [
        {
          number: seasonNumber,
          episodes: list(season?.episodes).flatMap((episode) => {
            const found = record(episode)
            const slug = text(found?.slug)
            const name = text(found?.name)
            const episodeNumber = number(found?.number)
            return slug && name && episodeNumber !== null ? [{ slug, name, number: episodeNumber }] : []
          }),
        },
      ]
    }),
    players: list(raw.players).flatMap((item) => {
      const player = record(item)
      const id = text(player?.id)
      const label = text(player?.label)
      return id && label ? [{ id, label }] : []
    }),
  }
}

export function parseDemoPlayer(body: string): DemoPlayerContract | null {
  const embed = text(read(body)?.embed)
  return embed ? { embed } : null
}
