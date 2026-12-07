import { usableName } from '../models/text'

export { foldName, usableName } from '../models/text'

export interface ParsedEpisodeTitle {
  series: string
  season: number
  episode: number
}

export interface HeadingPlace {
  seasonIndex: number
  index: number
  name: string | null
}

export interface HeadingInput {
  rawTitle: string | null
  subtitle: string | null
  seriesTitle: string | null
  hintName?: string | null
  place: HeadingPlace | null
  isMovie: boolean
  parsed?: ParsedEpisodeTitle | null
}

export interface Heading {
  kicker: string | null
  heading: string
  label: string | null
  spokenLabel: string | null
  episodeName: string | null
  documentTitle: string
  overlayTitle: string
  overlaySubtitle: string | null
  trackTitle: string | null
  trackSubtitle: string | null
}

const RAW_EPISODE = /^(.+?)\s*[|–—:·]\s*temporada\s+(\d+)\s*[-–—:|·]\s*epis.dio\s+(\d+)\s*$/i

export function parseEpisodeTitle(raw: string | null): ParsedEpisodeTitle | null {
  const match = raw ? RAW_EPISODE.exec(raw.trim()) : null
  if (!match) return null
  return { series: (match[1] as string).trim(), season: Number(match[2]), episode: Number(match[3]) }
}

export const spokenCode = (code: string | null): string | null => {
  const found = code ? /^T(\d+) E(\d+)$/.exec(code) : null
  return found ? `Temporada ${found[1]}, episódio ${found[2]}` : code
}

export function describeHeading(input: HeadingInput): Heading {
  const rawTitle = usableName(input.rawTitle)
  const subtitle = usableName(input.subtitle)
  const raw = rawTitle ?? 'Sem título'
  if (input.isMovie)
    return {
      kicker: null,
      heading: raw,
      label: null,
      spokenLabel: null,
      episodeName: null,
      documentTitle: raw,
      overlayTitle: raw,
      overlaySubtitle: null,
      trackTitle: rawTitle,
      trackSubtitle: subtitle,
    }
  const parsed = input.parsed ?? parseEpisodeTitle(rawTitle)
  const series =
    usableName(input.seriesTitle) ?? usableName(parsed?.series) ?? usableName(input.hintName) ?? subtitle
  const season = input.place ? input.place.seasonIndex + 1 : (parsed?.season ?? null)
  const episode = input.place ? input.place.index + 1 : (parsed?.episode ?? null)
  const label = season !== null && episode !== null ? `T${season} E${episode}` : null
  const episodeName = input.place?.name ?? null
  const heading = episodeName ?? (episode !== null ? `Episódio ${episode}` : raw)
  const documentTitle = `${[series, label].filter(Boolean).join(' ')}${episodeName ? `: ${episodeName}` : ''}`
  return {
    kicker: series,
    heading,
    label,
    spokenLabel: season !== null && episode !== null ? `Temporada ${season}, episódio ${episode}` : null,
    episodeName,
    documentTitle: documentTitle || raw,
    overlayTitle: series ?? heading,
    overlaySubtitle: [label, episodeName].filter(Boolean).join(' · ') || null,
    trackTitle:
      rawTitle ??
      (series && season !== null && episode !== null
        ? `${series} · Temporada ${season} · Episódio ${episode}`
        : null),
    trackSubtitle: subtitle ?? series,
  }
}
