import { PLACEHOLDER_PLAYER } from '../../adapters/demo'
import {
  type DemoEntryContract,
  DemoKind,
  type DemoSeasonContract,
  type DemoTitleContract,
} from '../../contract/in/demo'

export interface DemoResponse {
  status: number
  body: string
}

export type DemoOrigin = (path: string) => Promise<DemoResponse>

const PAGE_SIZE = 6

const GENRES: Readonly<Record<string, string>> = {
  acao: 'Action',
  aventura: 'Adventure',
  comedia: 'Comedy',
  drama: 'Drama',
  fantasia: 'Fantasy',
  misterio: 'Mystery',
  romance: 'Romance',
  'sci-fi': 'Science fiction',
  'slice-of-life': 'Slice of life',
  sobrenatural: 'Supernatural',
  esporte: 'Sports',
}

interface Seed {
  slug: string
  name: string
  kind: typeof DemoKind.Series | typeof DemoKind.Movie
  year: number
  score: number
  hue: number
  genres: string[]
  tagline: string
  synopsis: string
  seasons: string[][]
}

const SEEDS: readonly Seed[] = [
  {
    slug: 'lanternfish-harbor',
    name: 'Lanternfish Harbor',
    kind: DemoKind.Series,
    year: 2021,
    score: 8.6,
    hue: 28,
    genres: ['slice-of-life', 'fantasia', 'drama'],
    tagline: 'Every light in town is a promise.',
    synopsis:
      "Mara inherits her late aunt's lantern stall in a harbor town where the fish glow after dark. Each evening she learns another household secret hidden in the light.",
    seasons: [
      ['The Night Market Opens', 'A Net Full of Light', 'The Ferry That Never Docks', 'Salt and Paper Moons'],
      ['Low Tide', "The Lamp-Keeper's Debt", 'What the Harbor Remembers'],
    ],
  },
  {
    slug: 'clockwork-orchard',
    name: 'Clockwork Orchard',
    kind: DemoKind.Series,
    year: 2022,
    score: 8.3,
    hue: 140,
    genres: ['fantasia', 'aventura', 'sci-fi'],
    tagline: 'Some trees tell time.',
    synopsis:
      'An apprentice mechanic finds an orchard where every tree keeps time for a different village. When one tree stops, a whole valley starts losing its afternoons.',
    seasons: [['Seed One', 'The Gear Pruner', 'Rust in Bloom', 'Harvest Hour']],
  },
  {
    slug: 'hollow-bell-academy',
    name: 'Hollow Bell Academy',
    kind: DemoKind.Series,
    year: 2020,
    score: 7.9,
    hue: 265,
    genres: ['misterio', 'sobrenatural', 'drama'],
    tagline: 'Ring once. Listen twice.',
    synopsis:
      'At a hilltop school whose bell rings one time too many each night, three students track the missing hour to a classroom that is on no map.',
    seasons: [
      ['Ring Once', 'The Missing Hour', 'Bell Without a Rope', 'Last Chime'],
      ['The Unmapped Room', 'Echo Roll Call', 'The Bell Keeper'],
    ],
  },
  {
    slug: 'ember-courier',
    name: 'Ember Courier',
    kind: DemoKind.Series,
    year: 2023,
    score: 8.1,
    hue: 8,
    genres: ['acao', 'aventura'],
    tagline: 'Deliver it before the wind.',
    synopsis:
      'A courier who can carry fire in a glass jar delivers sealed letters across a country of dry forests, trying to reach every address before the wind does.',
    seasons: [['Ash Road', 'The Glass Jar', 'Letter Seven', 'Red Dawn at the Ridge']],
  },
  {
    slug: 'tidebreakers-united',
    name: 'Tidebreakers United',
    kind: DemoKind.Series,
    year: 2019,
    score: 7.6,
    hue: 195,
    genres: ['esporte', 'comedia'],
    tagline: 'Row loud, lose proudly.',
    synopsis:
      'A seaside club with one working boat and twelve very loud rowers enters its first regional regatta with nothing to lose except the boat.',
    seasons: [
      ['Twelve Oars, One Boat', 'The Practice Tide', 'Captain on Land', 'Regatta Eve'],
      ['Second Wind', 'The Rival Dock', 'Photo Finish'],
    ],
  },
  {
    slug: 'paper-crane-detectives',
    name: 'Paper Crane Detectives',
    kind: DemoKind.Series,
    year: 2024,
    score: 8.0,
    hue: 330,
    genres: ['misterio', 'comedia'],
    tagline: 'Fold the case, find the clue.',
    synopsis:
      'Two retired origami teachers open a detective agency whose only investigative tool is a very patient paper crane.',
    seasons: [['The Folded Alibi', 'A Crane in the Archive', 'Creases in the Story']],
  },
  {
    slug: 'the-starlit-ledger',
    name: 'The Starlit Ledger',
    kind: DemoKind.Series,
    year: 2022,
    score: 8.4,
    hue: 235,
    genres: ['sci-fi', 'drama', 'romance'],
    tagline: 'Every star has a balance.',
    synopsis:
      'A bookkeeper on a quiet space station balances the accounts for a thousand windows of light, and falls for the stargazer who keeps misreporting them.',
    seasons: [['Opening Balance', 'Rounding Error', 'The Night Audit', 'Carried Forward']],
  },
  {
    slug: 'moss-and-metal',
    name: 'Moss and Metal',
    kind: DemoKind.Series,
    year: 2021,
    score: 7.8,
    hue: 95,
    genres: ['slice-of-life', 'sci-fi'],
    tagline: 'Small repairs, long afternoons.',
    synopsis:
      'In a city taken back by moss, a repair robot and a retired gardener spend each season fixing small things that nobody remembers breaking.',
    seasons: [['Spring Rust', 'A Bench for Two', 'Summer Static']],
  },
  {
    slug: 'copper-kite-league',
    name: 'Copper Kite League',
    kind: DemoKind.Series,
    year: 2023,
    score: 7.7,
    hue: 45,
    genres: ['acao', 'esporte'],
    tagline: 'Own the quiet wind.',
    synopsis:
      'Teams of kite fighters battle for the sky over a copper-roofed city, where the best pilots win with the quietest wind.',
    seasons: [['First Line', 'The Copper Cup', 'Crosswind', 'Final String']],
  },
  {
    slug: 'the-last-lighthouse-train',
    name: 'The Last Lighthouse Train',
    kind: DemoKind.Movie,
    year: 2023,
    score: 8.5,
    hue: 175,
    genres: ['aventura', 'fantasia', 'drama'],
    tagline: 'One last ride along the lights.',
    synopsis:
      'On the night the coast line closes forever, a conductor and a stowaway ride the last train past every lighthouse that ever guided it.',
    seasons: [],
  },
  {
    slug: 'a-song-for-the-quiet-comet',
    name: 'A Song for the Quiet Comet',
    kind: DemoKind.Movie,
    year: 2021,
    score: 8.2,
    hue: 300,
    genres: ['romance', 'sci-fi'],
    tagline: 'It answers once in a lifetime.',
    synopsis:
      'A radio operator sends one song a night to a comet that answers only once every seventy-six years.',
    seasons: [],
  },
  {
    slug: 'night-bus-to-nowhere',
    name: 'Night Bus to Nowhere',
    kind: DemoKind.Movie,
    year: 2024,
    score: 7.5,
    hue: 55,
    genres: ['misterio', 'sobrenatural', 'comedia'],
    tagline: 'Mind the extra stop.',
    synopsis:
      'The last bus of the night keeps stopping at stops that are not on the route, and its six sleepy passengers must decide whether to get off.',
    seasons: [],
  },
]

const initialOf = (name: string): string =>
  name
    .replace(/^(the|an?) /i, '')
    .charAt(0)
    .toUpperCase()

const genreOf = (slug: string) => ({ slug, name: GENRES[slug] ?? slug })

function entryOf(seed: Seed): DemoEntryContract {
  return {
    slug: seed.slug,
    name: seed.name,
    kind: seed.kind,
    year: seed.year,
    score: seed.score,
    genres: seed.genres.map(genreOf),
    art: { hue: seed.hue, initial: initialOf(seed.name) },
  }
}

const ENTRIES = SEEDS.map(entryOf)
const SERIES = ENTRIES.filter((entry) => entry.kind === DemoKind.Series)
const MOVIES = ENTRIES.filter((entry) => entry.kind === DemoKind.Movie)

const episodeSlug = (seed: Seed, season: number, number: number) => `${seed.slug}-s${season}e${number}`

const player = (slug: string) => ({ id: `${slug}-player-1`, label: 'Player de exemplo' })

function seasonsOf(seed: Seed): DemoSeasonContract[] {
  return seed.seasons.map((names, seasonIndex) => ({
    number: seasonIndex + 1,
    episodes: names.map((name, index) => ({
      slug: episodeSlug(seed, seasonIndex + 1, index + 1),
      number: index + 1,
      name,
    })),
  }))
}

function titleOf(slug: string): DemoTitleContract | null {
  for (const seed of SEEDS) {
    const entry = entryOf(seed)
    const base = { series: null, tagline: seed.tagline, synopsis: seed.synopsis }
    if (seed.slug === slug)
      return {
        ...base,
        entry,
        seasons: seasonsOf(seed),
        players: seed.kind === DemoKind.Movie ? [player(seed.slug)] : [],
      }
    for (const season of seasonsOf(seed)) {
      const episode = season.episodes.find((candidate) => candidate.slug === slug)
      if (episode)
        return {
          ...base,
          entry: { ...entry, slug, name: episode.name, kind: DemoKind.Episode },
          series: seed.name,
          seasons: [],
          players: [player(slug)],
        }
    }
  }
  return null
}

const PLAYER_ID = /^(.+)-player-1$/

const json = (value: unknown): DemoResponse => ({ status: 200, body: JSON.stringify(value) })
const missing: DemoResponse = { status: 404, body: '' }

function pageOf(entries: DemoEntryContract[], number: number): DemoResponse {
  const pageCount = Math.max(1, Math.ceil(entries.length / PAGE_SIZE))
  if (!Number.isInteger(number) || number < 1 || number > pageCount) return missing
  return json({
    page: number,
    pageCount,
    entries: entries.slice((number - 1) * PAGE_SIZE, number * PAGE_SIZE),
  })
}

export const builtInOrigin: DemoOrigin = async (path) => {
  const url = new URL(path, 'http://demo.invalid')
  const number = Number(url.searchParams.get('page') ?? 1)
  const [, section = '', name = ''] = url.pathname.split('/')
  switch (section) {
    case 'home':
      return json({
        featured: [SERIES[0], SERIES[1], MOVIES[0], SERIES[3]],
        shelves: [
          { heading: 'Novidades da temporada', entries: SERIES.filter((entry) => (entry.year ?? 0) >= 2023) },
          {
            heading: 'Top 10 séries populares',
            entries: [...SERIES].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 6),
          },
          { heading: 'Filmes', entries: MOVIES },
        ],
      })
    case 'search': {
      const query = (url.searchParams.get('q') ?? '').toLowerCase()
      return json({ results: ENTRIES.filter((entry) => entry.name.toLowerCase().includes(query)) })
    }
    case 'catalog':
      return name === 'series' ? pageOf(SERIES, number) : name === 'movies' ? pageOf(MOVIES, number) : missing
    case 'genres':
      return Object.hasOwn(GENRES, name)
        ? pageOf(
            ENTRIES.filter((entry) => entry.genres.some((genre) => genre.slug === name)),
            number,
          )
        : missing
    case 'titles': {
      const title = titleOf(name)
      return title ? json(title) : missing
    }
    case 'players': {
      const base = PLAYER_ID.exec(name)?.[1]
      return base && titleOf(base)?.players.length ? json({ embed: PLACEHOLDER_PLAYER }) : missing
    }
    default:
      return missing
  }
}
