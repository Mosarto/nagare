import { describe, expect, test } from 'bun:test'
import {
  clockLabel,
  continueCards,
  dayLabel,
  FavouriteOrder,
  groupByDay,
  historyItem,
  pickRandom,
  remainingLabel,
  seriesIdsOf,
  sortFavourites,
  surpriseCandidates,
  surprisePageNumber,
} from '../../src/logic/library'
import { dismissSeries, normalizeTracking, recordProgress, restoreSeries } from '../../src/logic/tracking'
import type { Card, Page, Title } from '../../src/models/content'
import { EMPTY_TRACKING, type MediaRef, type Tracking } from '../../src/models/tracking'

const episode = (id: string, name: string) => ({ id, title: `T ${name}`, name, thumb: `${id}.jpg` })
const series: Title = {
  id: 's1',
  provider: 'p',
  title: 'Show',
  subtitle: null,
  cover: null,
  synopsis: null,
  info: {},
  genres: [],
  players: [],
  seasons: [
    { name: 'T1', episodes: [episode('e1', 'Um'), episode('e2', 'Dois'), episode('e3', 'Três')] },
    { name: 'T2', episodes: [episode('e4', 'Quatro')] },
  ],
}
const ref = (id: string, extra: Partial<MediaRef> = {}): MediaRef => ({
  id,
  title: `ep ${id}`,
  subtitle: 'SHOW',
  image: `${id}.png`,
  seriesId: 's1',
  ...extra,
})
const at = (tracking: Tracking, id: string, position: number, time: number, extra?: Partial<MediaRef>) =>
  recordProgress(tracking, ref(id, extra), position, 1000, time)

describe('continueCards', () => {
  test('one card per series, the newest episode, with code, name and time left', () => {
    let tracking = at(EMPTY_TRACKING, 'e1', 100, 1)
    tracking = at(tracking, 'e2', 400, 2)
    const [card, ...others] = continueCards(tracking, { s1: series })
    expect(others).toEqual([])
    expect(card).toMatchObject({ id: 'e2', code: 'T1 E2', episode: 'Dois', series: 'Show', next: false })
    expect(card?.remainingSec).toBe(600)
    expect(card?.ratio).toBeCloseTo(0.4)
  })

  test('a finished episode rolls to the next one when the series is known, across seasons', () => {
    let tracking = at(EMPTY_TRACKING, 'e3', 990, 1)
    const [card] = continueCards(tracking, { s1: series })
    expect(card).toMatchObject({ id: 'e4', code: 'T2 E1', next: true, ratio: 0, remainingSec: null })
    tracking = at(tracking, 'e4', 500, 2)
    expect(continueCards(tracking, { s1: series })[0]).toMatchObject({ id: 'e4', next: false })
  })

  test('a finished episode leaves the row when the series is unknown or has no next episode', () => {
    expect(continueCards(at(EMPTY_TRACKING, 'e1', 990, 1), {})).toEqual([])
    expect(continueCards(at(EMPTY_TRACKING, 'e4', 990, 1), { s1: series })).toEqual([])
  })

  test('an unfinished episode of an unknown series still shows the stored names', () => {
    const [card] = continueCards(at(EMPTY_TRACKING, 'e1', 100, 1), {})
    expect(card).toMatchObject({ id: 'e1', series: 'Show', code: null, episode: 'ep e1' })
  })

  test('a dismissed series stays hidden until it is watched again, and can be restored', () => {
    const watched = at(EMPTY_TRACKING, 'e1', 100, 10)
    const dismissed = dismissSeries(watched, 's1', 20)
    expect(continueCards(dismissed, { s1: series })).toEqual([])
    expect(continueCards(restoreSeries(dismissed, 's1'), { s1: series })).toHaveLength(1)
    expect(continueCards(at(dismissed, 'e2', 100, 30), { s1: series })[0]?.id).toBe('e2')
  })

  test('an entry saved before seriesId existed joins the series with the same name', () => {
    let tracking = at(EMPTY_TRACKING, 'e1', 100, 1)
    tracking = at(tracking, 'e2', 200, 2, { seriesId: null })
    expect(continueCards(tracking, {})).toHaveLength(1)
    expect(seriesIdsOf(tracking.history)).toEqual(['s1'])
  })

  test('different series sort by the last time watched', () => {
    let tracking = at(EMPTY_TRACKING, 'e1', 100, 1)
    tracking = recordProgress(
      tracking,
      { id: 'm1', title: 'Filme', subtitle: null, image: null },
      50,
      1000,
      5,
    )
    expect(continueCards(tracking, {}).map((card) => card.id)).toEqual(['m1', 'e1'])
  })
})

describe('remainingLabel', () => {
  test('minutes round up and long spans use hours', () => {
    expect(remainingLabel(null)).toBeNull()
    expect(remainingLabel(30)).toBe('faltam menos de 1 min')
    expect(remainingLabel(61)).toBe('faltam 2 min')
    expect(remainingLabel(12 * 60)).toBe('faltam 12 min')
    expect(remainingLabel(3600)).toBe('faltam 1 h')
    expect(remainingLabel(3600 + 5 * 60)).toBe('faltam 1 h 5 min')
  })
})

describe('history by day', () => {
  const now = new Date(2026, 11, 6, 15, 0).getTime()
  const entry = (id: string, when: Date) => ({ ...ref(id), watchedAt: when.getTime() })
  test('groups newest first with today, yesterday and older days', () => {
    const groups = groupByDay(
      [
        entry('old', new Date(2026, 10, 30, 22, 0)),
        entry('a', new Date(2026, 11, 6, 9, 0)),
        entry('b', new Date(2026, 11, 6, 14, 0)),
        entry('y', new Date(2026, 11, 5, 23, 59)),
      ],
      now,
    )
    expect(groups.map((group) => group.kind)).toEqual(['today', 'yesterday', 'date'])
    expect(groups[0]?.entries.map((item) => item.id)).toEqual(['b', 'a'])
    expect(dayLabel(groups[0] as never, now)).toBe('Hoje')
    expect(dayLabel(groups[1] as never, now)).toBe('Ontem')
    expect(dayLabel(groups[2] as never, now)).toMatch(/^Segunda-feira, 30 de novembro$/)
  })

  test('another year shows the year and the clock is two digits', () => {
    const [group] = groupByDay([entry('x', new Date(2025, 0, 2, 8, 5))], now)
    expect(dayLabel(group as never, now)).toContain('2025')
    expect(clockLabel(new Date(2026, 0, 1, 8, 5).getTime())).toBe('08:05')
  })

  test('a history item reads series data when known and the stored names otherwise', () => {
    const tracking = at(EMPTY_TRACKING, 'e2', 990, 1)
    const known = historyItem(tracking.history[0] as never, tracking, { s1: series })
    expect(known).toMatchObject({ code: 'T1 E2', episode: 'Dois', finished: true, remainingSec: null })
    const unknown = historyItem(tracking.history[0] as never, tracking, {})
    expect(unknown).toMatchObject({ code: null, series: 'Show', episode: 'ep e2' })
  })

  test('old stored episode strings are split into a code instead of shown raw', () => {
    const tracking = at(EMPTY_TRACKING, 'e2', 990, 1)
    const entry = {
      ...(tracking.history[0] as object),
      title: 'Cinderwake | Temporada 1 - Episódio 3',
      subtitle: 'CINDERWAKE',
    } as never
    expect(historyItem(entry, tracking, {})).toMatchObject({
      series: 'Cinderwake',
      code: 'T1 E3',
      episode: null,
    })
  })

  test('a history row shows the episode thumbnail when known and flags a cover fallback', () => {
    const tracking = at(EMPTY_TRACKING, 'e2', 990, 1)
    const entry = {
      ...(tracking.history[0] as never as { id: string }),
      image: 'https://x/cover/a.webp',
    } as never
    const withThumb = historyItem(entry, tracking, {
      s1: {
        ...series,
        seasons: [
          {
            name: 'S',
            episodes: [{ id: 'e2', title: null, name: 'Dois', thumb: 'https://x/episode/e2.jpg' }],
          },
        ],
      },
    })
    expect(withThumb).toMatchObject({ image: 'https://x/episode/e2.jpg', art: 'thumb' })
    expect(historyItem(entry, tracking, {})).toMatchObject({ image: 'https://x/cover/a.webp', art: 'cover' })
    const stored = { ...(entry as object), thumb: 'https://x/episode/own.jpg' } as never
    expect(historyItem(stored, tracking, {})).toMatchObject({
      image: 'https://x/episode/own.jpg',
      art: 'thumb',
    })
  })
})

describe('favourites order and random pick', () => {
  const fav = (id: string, title: string | null, addedAt: number) => ({
    id,
    title,
    subtitle: null,
    image: null,
    addedAt,
  })
  const list = [fav('a', 'Zeta', 1), fav('b', 'água', 3), fav('c', null, 2), fav('d', 'Alfa', 4)]
  test('recent first, or A to Z with accents folded and unnamed last', () => {
    expect(sortFavourites(list, FavouriteOrder.Recent).map((item) => item.id)).toEqual(['d', 'b', 'c', 'a'])
    expect(sortFavourites(list, FavouriteOrder.Alphabetical).map((item) => item.id)).toEqual([
      'b',
      'd',
      'a',
      'c',
    ])
  })

  test('stored shouted subtitles are normalized on read', () => {
    const shouted = [{ ...fav('a', 'Cinderwake', 1), subtitle: 'CINDERWAKE' }]
    expect(sortFavourites(shouted, FavouriteOrder.Recent)[0]?.subtitle).toBe('Cinderwake')
  })

  test('the random pick skips the last one and handles empty pools', () => {
    const pool = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
    expect(pickRandom(pool, 'a', () => 0)?.id).toBe('b')
    expect(pickRandom(pool, 'a', () => 0.999)?.id).toBe('c')
    expect(pickRandom(pool, null, () => 1)?.id).toBe('c')
    expect(pickRandom([], null, () => 0)).toBeNull()
    expect(pickRandom([{ id: 'a' }], 'a', () => 0)).toBeNull()
  })

  test('candidates are posters only, unique, and skip movie sections', () => {
    const card = (id: string, shape: Card['shape'] = 'poster'): Card => ({
      id,
      shape,
      title: id,
      subtitle: null,
      image: null,
      tags: [],
    })
    const page: Page = {
      provider: 'p',
      page: 1,
      lastPage: 3,
      items: [card('a'), card('b'), card('w', 'wide')],
    }
    const home = {
      provider: 'p',
      slides: [],
      sections: [
        { title: 'Animes populares', items: [card('b'), card('c')] },
        { title: 'Filmes', items: [card('m')] },
      ],
    }
    expect(surpriseCandidates([page], home).map((item) => item.id)).toEqual(['a', 'b', 'c'])
  })

  test('the page to fetch is always within the known pages', () => {
    expect(surprisePageNumber(null, () => 0.9)).toBe(1)
    expect(surprisePageNumber(1, () => 0.9)).toBe(1)
    expect(surprisePageNumber(5, () => 0)).toBe(1)
    expect(surprisePageNumber(5, () => 0.999)).toBe(5)
  })
})

describe('normalizeTracking', () => {
  test('data stored before the change still loads, and bad entries are dropped', () => {
    const old = {
      progress: { a: { id: 'a', positionSec: 5, durationSec: 10, updatedAt: 77 } },
      history: [{ id: 'a', title: 'A', subtitle: null, image: null }, { title: 'no id' }, null],
      favourites: [{ id: 'f', title: 'F', subtitle: null, image: null }],
    }
    const tracking = normalizeTracking(old)
    expect(tracking.history).toEqual([
      {
        audio: null,
        thumb: null,
        id: 'a',
        title: 'A',
        subtitle: null,
        image: null,
        seriesId: null,
        watchedAt: 77,
      },
    ])
    expect(tracking.favourites[0]?.addedAt).toBe(0)
    expect(tracking.dismissed).toBeUndefined()
    expect(normalizeTracking('x')).toEqual(EMPTY_TRACKING)
    expect(normalizeTracking({ history: 3, progress: 4 }).history).toEqual([])
  })
})

describe('blank names on the device', () => {
  test('a stored blank name never reaches a continue card or a favourite', () => {
    const tracking = at(EMPTY_TRACKING, 'e9', 100, 1, {
      title: '   ',
      subtitle: '   ',
      seriesId: null,
    })
    expect(continueCards(tracking, {})[0]?.series).toBe('Título')
    const sorted = sortFavourites(
      [{ ...ref('f1', { title: '   ', subtitle: null }), addedAt: 1 }],
      FavouriteOrder.Recent,
    )
    expect(sorted[0]?.title).toBeNull()
  })
})
