import {
  type DemoArtContract,
  type DemoEntryContract,
  type DemoHomeContract,
  DemoKind,
  type DemoListingContract,
  type DemoPlayerContract,
  type DemoSearchContract,
  type DemoTitleContract,
} from '../contract/in/demo'
import {
  type Card,
  CatalogKind,
  type ContentRef,
  type Home,
  type Page,
  type SearchHit,
  type Title,
} from '../models/content'
import { VideoKind, type VideoSource } from '../models/player'
import { Provider } from '../models/provider'

const demoRef = (key: string): ContentRef => ({ provider: Provider.Demo, key })

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const SLUG_MAX = 120
export const PLACEHOLDER_PLAYER = '/demo-player.html'

export const isDemoSlug = (key: string): boolean => key.length <= SLUG_MAX && SLUG.test(key)

const CATALOG_PATHS: Readonly<Record<CatalogKind, string>> = {
  [CatalogKind.Anime]: 'series',
  [CatalogKind.Movie]: 'movies',
}

export const catalogKindToDemoPath = (kind: CatalogKind): string => CATALOG_PATHS[kind]

const Shape = {
  Poster: { width: 400, height: 600 },
  Wide: { width: 800, height: 450 },
} as const

function artToImage(
  art: DemoArtContract,
  shape: (typeof Shape)[keyof typeof Shape],
  label = art.initial,
): string {
  const { width, height } = shape
  const hue = ((Math.round(art.hue) % 360) + 360) % 360
  const far = (hue + 50) % 360
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="hsl(${hue} 70% 40%)"/>` +
    `<stop offset="1" stop-color="hsl(${far} 75% 16%)"/></linearGradient></defs>` +
    `<rect width="${width}" height="${height}" fill="url(#g)"/>` +
    `<circle cx="${width * 0.78}" cy="${height * 0.22}" r="${height * 0.28}" fill="#fff" fill-opacity="0.08"/>` +
    `<text x="50%" y="52%" text-anchor="middle" dominant-baseline="middle" ` +
    `font-family="Georgia, serif" font-size="${Math.round(height * 0.46)}" fill="#fff" fill-opacity="0.88">${label}</text></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg).replaceAll('(', '%28').replaceAll(')', '%29')}`
}

const poster = (entry: DemoEntryContract): string | null =>
  entry.art ? artToImage(entry.art, Shape.Poster) : null

const wide = (entry: DemoEntryContract): string | null =>
  entry.art ? artToImage(entry.art, Shape.Wide) : null

function entryToCard(entry: DemoEntryContract): Card {
  return {
    ref: demoRef(entry.slug),
    title: entry.name,
    subtitle: entry.genres.map((genre) => genre.name).join(' / ') || null,
    image: poster(entry),
    tags: ['HD', ...(entry.score === null ? [] : [entry.score.toFixed(1)])],
  }
}

export function demoHomeContractToHome(contract: DemoHomeContract): Home {
  return {
    slides: contract.featured.map((entry) => ({ ref: demoRef(entry.slug), image: wide(entry) })),
    sections: contract.shelves.flatMap((shelf) =>
      shelf.entries.length ? [{ title: shelf.heading, items: shelf.entries.map(entryToCard) }] : [],
    ),
  }
}

export function demoListingContractToPage(contract: DemoListingContract): Page<Card> {
  return {
    page: contract.page,
    lastPage: contract.pageCount,
    items: contract.entries.map(entryToCard),
  }
}

const capitalized = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1)

export function demoSearchContractToHits(contract: DemoSearchContract): SearchHit[] {
  return contract.results.map((entry) => ({
    ref: demoRef(entry.slug),
    name: entry.name,
    image: poster(entry),
    kind: capitalized(entry.kind),
  }))
}

export function demoTitleContractToTitle(contract: DemoTitleContract): Title {
  const { entry } = contract
  const episodes = contract.seasons.reduce((total, season) => total + season.episodes.length, 0)
  const isEpisode = entry.kind === DemoKind.Episode
  return {
    ref: demoRef(entry.slug),
    title: isEpisode && contract.series ? `${contract.series}: ${entry.name}` : entry.name,
    subtitle: isEpisode ? contract.series : contract.tagline,
    cover: poster(entry),
    synopsis: contract.synopsis,
    info: {
      Type: capitalized(entry.kind),
      Year: entry.year === null ? null : String(entry.year),
      ...(episodes > 0 ? { Episodes: String(episodes) } : {}),
    },
    genres: entry.genres.map((genre) => genre.name),
    seasons: contract.seasons.map((season) => ({
      name: `Season ${season.number}`,
      episodes: season.episodes.map((episode) => ({
        ref: demoRef(episode.slug),
        title: `Episode ${episode.number}`,
        name: episode.name,
        thumb: entry.art ? artToImage(entry.art, Shape.Wide, String(episode.number)) : null,
      })),
    })),
    players: contract.players.map((player) => ({ ref: demoRef(player.id), name: player.label })),
  }
}

const isHttps = (url: string): boolean => URL.canParse(url) && new URL(url).protocol === 'https:'

export function demoPlayerContractToVideo(contract: DemoPlayerContract): VideoSource | null {
  const url = contract.embed
  return url === PLACEHOLDER_PLAYER || isHttps(url) ? { kind: VideoKind.Iframe, url } : null
}
