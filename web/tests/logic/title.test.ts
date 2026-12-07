import { describe, expect, test } from 'bun:test'
import {
  continueTarget,
  episodeCode,
  episodeRanges,
  locateEpisode,
  neighbourEpisodes,
  rangeIndexOf,
  rangeLabel,
} from '../../src/logic/title'
import { resumeStart } from '../../src/logic/tracking'
import type { Episode, Title } from '../../src/models/content'
import { EMPTY_TRACKING, type Tracking } from '../../src/models/tracking'

const episode = (id: string): Episode => ({ id, title: id, name: null, thumb: null })
const title = (seasons: string[][]): Title => ({
  id: 'show',
  provider: 'p',
  title: 'Show',
  subtitle: null,
  cover: null,
  synopsis: null,
  info: {},
  genres: [],
  seasons: seasons.map((ids, index) => ({ name: `S${index + 1}`, episodes: ids.map(episode) })),
  players: [],
})
const show = title([
  ['a', 'b', 'c'],
  ['d', 'e'],
])

const watched = (id: string, position: number, duration: number, at: number): Tracking => ({
  progress: { [id]: { id, positionSec: position, durationSec: duration, updatedAt: at } },
  history: [{ id, title: id, subtitle: null, image: null, watchedAt: at }],
  favourites: [],
})

describe('episode ranges', () => {
  test('splits a long season into chunks and keeps the remainder', () => {
    expect(episodeRanges(366)).toHaveLength(8)
    expect(episodeRanges(366)[7]).toEqual({ start: 350, end: 366 })
    expect(episodeRanges(50)).toEqual([{ start: 0, end: 50 }])
    expect(episodeRanges(0)).toEqual([])
  })

  test('finds the chunk that holds an index', () => {
    expect(rangeIndexOf(0)).toBe(0)
    expect(rangeIndexOf(49)).toBe(0)
    expect(rangeIndexOf(50)).toBe(1)
    expect(rangeIndexOf(365)).toBe(7)
  })

  test('labels are one-based', () => {
    expect(rangeLabel({ start: 0, end: 50 })).toBe('1 a 50')
    expect(rangeLabel({ start: 350, end: 351 })).toBe('351')
  })
})

describe('locating episodes', () => {
  test('returns season, position and the episode', () => {
    expect(locateEpisode(show, 'e')).toMatchObject({ seasonIndex: 1, index: 1 })
    expect(locateEpisode(show, 'zzz')).toBeNull()
  })

  test('the code is one-based', () => {
    const place = locateEpisode(show, 'e')
    expect(place && episodeCode(place)).toBe('T2 E2')
  })

  test('neighbours cross season borders', () => {
    expect(neighbourEpisodes(show, 'c').next?.id).toBe('d')
    expect(neighbourEpisodes(show, 'd').previous?.id).toBe('c')
    expect(neighbourEpisodes(show, 'a').previous).toBeNull()
    expect(neighbourEpisodes(show, 'e').next).toBeNull()
  })
})

describe('continue target', () => {
  test('nothing watched gives no target', () => {
    expect(continueTarget(show, EMPTY_TRACKING)).toBeNull()
  })

  test('an unfinished episode is resumed', () => {
    const target = continueTarget(show, watched('b', 100, 1400, 1))
    expect(target?.place.episode.id).toBe('b')
    expect(target?.resuming).toBe(true)
  })

  test('a finished episode points to the next one, across seasons', () => {
    const target = continueTarget(show, watched('c', 1390, 1400, 1))
    expect(target?.place.episode.id).toBe('d')
    expect(target?.resuming).toBe(false)
  })

  test('the finished last episode leaves no target', () => {
    expect(continueTarget(show, watched('e', 1390, 1400, 1))).toBeNull()
  })

  test('history of other titles is ignored', () => {
    expect(continueTarget(show, watched('other', 10, 100, 1))).toBeNull()
    expect(continueTarget(title([]), watched('show', 10, 100, 1))).toBeNull()
  })
})

describe('resume start', () => {
  const progress = (position: number, duration: number) => watched('x', position, duration, 1).progress.x

  test('resumes at the saved second', () => {
    expect(resumeStart(progress(300.7, 1400), 1400)).toBe(300)
  })

  test('starts over when there is no progress or it is only a few seconds', () => {
    expect(resumeStart(undefined, 1400)).toBe(0)
    expect(resumeStart(progress(3, 1400), 1400)).toBe(0)
  })

  test('starts over within the last 30 seconds', () => {
    expect(resumeStart(progress(1375, 1400), 1400)).toBe(0)
    expect(resumeStart(progress(1360, 1400), 1400)).toBe(0)
  })

  test('starts over once the episode counts as watched', () => {
    expect(resumeStart(progress(1300, 1400), 1400)).toBe(0)
  })

  test('uses the real duration of the loaded media for the tail rule', () => {
    expect(resumeStart(progress(580, 600), 620)).toBe(0)
    expect(resumeStart(progress(500, 1000), 1000)).toBe(500)
  })
})
