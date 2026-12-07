import { describe, expect, test } from 'bun:test'
import {
  catalogKindToDemoPath,
  demoHomeContractToHome,
  demoListingContractToPage,
  demoPlayerContractToVideo,
  demoSearchContractToHits,
  demoTitleContractToTitle,
  isDemoSlug,
} from '../../src/adapters/demo'
import type { DemoEntryContract } from '../../src/contract/in/demo'
import { CatalogKind } from '../../src/models/content'

const entry = (overrides: Partial<DemoEntryContract> = {}): DemoEntryContract => ({
  slug: 'moon-tea',
  name: 'Moon Tea',
  kind: 'series',
  year: 2022,
  score: 8,
  genres: [
    { slug: 'drama', name: 'Drama' },
    { slug: 'comedia', name: 'Comedy' },
  ],
  art: { hue: 400, initial: 'M' },
  ...overrides,
})
const ref = (key: string) => ({ provider: 'demo', key })
const decode = (image: string | null) => decodeURIComponent((image ?? '').replace('data:image/svg+xml,', ''))

describe('keys', () => {
  test('only lowercase slugs of a bounded size are accepted', () => {
    expect(isDemoSlug('moon-tea-s1e2')).toBe(true)
    for (const key of ['Moon', 'moon_tea', '-moon', 'moon-', 'a--b', '../x', '', 'a'.repeat(121)])
      expect(isDemoSlug(key)).toBe(false)
  })

  test('catalog kinds map to the paths of the origin', () => {
    expect(catalogKindToDemoPath(CatalogKind.Anime)).toBe('series')
    expect(catalogKindToDemoPath(CatalogKind.Movie)).toBe('movies')
  })
})

describe('cards and listings', () => {
  test('a card carries the genres, a generated cover and the quality and score tags', () => {
    const page = demoListingContractToPage({
      page: 3,
      pageCount: 1,
      entries: [entry(), entry({ art: null, genres: [], score: null })],
    })
    expect(page).toMatchObject({ page: 3, lastPage: 1 })
    expect(page.items[0]).toMatchObject({
      ref: ref('moon-tea'),
      title: 'Moon Tea',
      subtitle: 'Drama / Comedy',
      tags: ['HD', '8.0'],
    })
    expect(page.items[1]).toMatchObject({ image: null, subtitle: null, tags: ['HD'] })
  })

  test('the cover is a self-contained SVG: a gradient with the initial, hue wrapped into range', () => {
    const [card] = demoListingContractToPage({ page: 1, pageCount: 1, entries: [entry()] }).items
    expect(card?.image).toStartWith('data:image/svg+xml,')
    const svg = decode(card?.image ?? null)
    expect(svg).toContain('viewBox="0 0 400 600"')
    expect(svg).toContain('hsl(40 70% 40%)')
    expect(svg).toContain('>M</text>')
    expect(card?.image).not.toContain('(')
    expect(card?.image).not.toContain(')')
    expect(svg).not.toContain('http://www.w3.org/1999/xlink')
    expect(svg.match(/https?:\/\/[^"]+/g)).toEqual(['http://www.w3.org/2000/svg'])
  })

  test('negative hues wrap too', () => {
    const [card] = demoListingContractToPage({
      page: 1,
      pageCount: 1,
      entries: [entry({ art: { hue: -30, initial: 'Q' } })],
    }).items
    expect(decode(card?.image ?? null)).toContain('hsl(330 70% 40%)')
  })

  test('home: wide slides, and empty shelves are dropped', () => {
    const home = demoHomeContractToHome({
      featured: [entry(), entry({ art: null, slug: 'plain' })],
      shelves: [
        { heading: 'Shelf', entries: [entry()] },
        { heading: 'Empty', entries: [] },
      ],
    })
    expect(home.slides.map((slide) => slide.ref.key)).toEqual(['moon-tea', 'plain'])
    expect(decode(home.slides[0]?.image ?? null)).toContain('viewBox="0 0 800 450"')
    expect(home.slides[1]?.image).toBeNull()
    expect(home.sections.map((section) => section.title)).toEqual(['Shelf'])
  })

  test('search hits say whether they are a series or a movie', () => {
    const hits = demoSearchContractToHits({
      results: [entry(), entry({ kind: 'movie', slug: 'film', art: null })],
    })
    expect(hits.map((hit) => [hit.ref.key, hit.kind])).toEqual([
      ['moon-tea', 'Series'],
      ['film', 'Movie'],
    ])
    expect(hits[1]?.image).toBeNull()
  })
})

describe('titles', () => {
  const base = { series: null, tagline: 'Tagline', synopsis: 'Synopsis', players: [] }

  test('a series lists its seasons and episodes with generated thumbnails', () => {
    const title = demoTitleContractToTitle({
      ...base,
      entry: entry(),
      seasons: [{ number: 2, episodes: [{ slug: 'moon-tea-s2e1', number: 1, name: 'First' }] }],
    })
    expect(title).toMatchObject({
      ref: ref('moon-tea'),
      title: 'Moon Tea',
      subtitle: 'Tagline',
      synopsis: 'Synopsis',
      genres: ['Drama', 'Comedy'],
      info: { Type: 'Series', Year: '2022', Episodes: '1' },
      players: [],
    })
    expect(title.seasons).toMatchObject([
      { name: 'Season 2', episodes: [{ ref: ref('moon-tea-s2e1'), title: 'Episode 1', name: 'First' }] },
    ])
    expect(decode(title.seasons[0]?.episodes[0]?.thumb ?? null)).toContain('>1</text>')
  })

  test('an episode names its series and carries the players', () => {
    const title = demoTitleContractToTitle({
      ...base,
      entry: entry({ kind: 'episode', slug: 'moon-tea-s1e1', name: 'First', year: null }),
      series: 'Moon Tea',
      seasons: [],
      players: [{ id: 'moon-tea-s1e1-player-1', label: 'Player' }],
    })
    expect(title).toMatchObject({
      title: 'Moon Tea: First',
      subtitle: 'Moon Tea',
      info: { Type: 'Episode', Year: null },
      players: [{ ref: ref('moon-tea-s1e1-player-1'), name: 'Player' }],
    })
    expect(title.info).not.toHaveProperty('Episodes')
  })

  test('an episode without a series keeps its own name, and a missing cover stays missing', () => {
    const title = demoTitleContractToTitle({
      ...base,
      entry: entry({ kind: 'episode', art: null }),
      seasons: [{ number: 1, episodes: [{ slug: 'x', number: 1, name: 'X' }] }],
    })
    expect(title).toMatchObject({ title: 'Moon Tea', subtitle: null, cover: null })
    expect(title.seasons[0]?.episodes[0]?.thumb).toBeNull()
  })
})

describe('the embed address', () => {
  const video = (embed: string) => demoPlayerContractToVideo({ embed })

  test('the placeholder page and https addresses become an iframe', () => {
    expect(video('/demo-player.html')).toEqual({ kind: 'iframe', url: '/demo-player.html' })
    expect(video('https://player.example.test/e/1')).toEqual({
      kind: 'iframe',
      url: 'https://player.example.test/e/1',
    })
  })

  test('everything else is refused: plain http, other paths, protocol-relative and script addresses', () => {
    for (const embed of [
      'http://player.example.test/e/1',
      '/other.html',
      '//evil.example.test/x',
      'javascript:alert(1)',
      'data:text/html,<b>x</b>',
      'not a url',
    ])
      expect(video(embed)).toBeNull()
  })
})
