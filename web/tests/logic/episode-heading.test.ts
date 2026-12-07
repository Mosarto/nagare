import { describe, expect, test } from 'bun:test'
import {
  describeHeading,
  foldName,
  parseEpisodeTitle,
  spokenCode,
  usableName,
} from '../../src/logic/episode-heading'
import { countdownRunning } from '../../src/logic/player'
import {
  candidateNames,
  containsEpisode,
  displayName,
  exactMatches,
  matchingSeries,
  nameFromCover,
  rememberSeries,
  sanitizeSeriesMap,
} from '../../src/logic/series-resolver'
import type { Title } from '../../src/models/content'

const place = { seasonIndex: 0, index: 1, name: 'O Trabalho de um Vigia' }

describe('parseEpisodeTitle', () => {
  test('reads the raw API string', () => {
    expect(parseEpisodeTitle('Cinderwake | Temporada 1 - Episódio 10')).toEqual({
      series: 'Cinderwake',
      season: 1,
      episode: 10,
    })
    expect(parseEpisodeTitle('Kasumi no Tower (Dublado) | Temporada 2 - Episódio 9')?.series).toBe(
      'Kasumi no Tower (Dublado)',
    )
  })
  test('tolerates cleaned separators and casing', () => {
    expect(parseEpisodeTitle('CINDERWAKE – TEMPORADA 1 – EPISÓDIO 2')?.episode).toBe(2)
    expect(parseEpisodeTitle('Cinderwake · Temporada 1 · Episódio 2')?.episode).toBe(2)
    expect(parseEpisodeTitle('Cinderwake: Temporada 3 - Episodio 4')?.season).toBe(3)
  })
  test('rejects other text', () => {
    expect(parseEpisodeTitle('Cinderwake')).toBeNull()
    expect(parseEpisodeTitle(null)).toBeNull()
  })
})

describe('describeHeading', () => {
  test('episode name becomes the heading and the series the kicker', () => {
    const heading = describeHeading({
      rawTitle: 'Cinderwake | Temporada 1 - Episódio 2',
      subtitle: 'CINDERWAKE',
      seriesTitle: 'Cinderwake',
      place,
      isMovie: false,
    })
    expect(heading.kicker).toBe('Cinderwake')
    expect(heading.heading).toBe('O Trabalho de um Vigia')
    expect(heading.label).toBe('T1 E2')
    expect(heading.documentTitle).toBe('Cinderwake T1 E2: O Trabalho de um Vigia')
    expect(heading.overlaySubtitle).toBe('T1 E2 · O Trabalho de um Vigia')
  })
  test('falls back to the episode number and the parsed series', () => {
    const heading = describeHeading({
      rawTitle: 'Cinderwake | Temporada 1 - Episódio 137',
      subtitle: 'CINDERWAKE',
      seriesTitle: null,
      place: null,
      isMovie: false,
    })
    expect(heading.heading).toBe('Episódio 137')
    expect(heading.kicker).toBe('Cinderwake')
    expect(heading.label).toBe('T1 E137')
  })
  test('movies keep their title', () => {
    const heading = describeHeading({
      rawTitle: 'Filme',
      subtitle: null,
      seriesTitle: null,
      place: null,
      isMovie: true,
    })
    expect(heading.heading).toBe('Filme')
    expect(heading.kicker).toBeNull()
  })
})

describe('blank titles', () => {
  test('a blank title is never a name', () => {
    expect(usableName('   ')).toBeNull()
    expect(usableName(null)).toBeNull()
    expect(usableName('  Cinderwake ')).toBe('Cinderwake')
  })
  test('the heading falls back to the card name and the episode number', () => {
    const heading = describeHeading({
      rawTitle: '   ',
      subtitle: null,
      seriesTitle: null,
      hintName: 'Tsuki no Archive',
      place: { seasonIndex: 1, index: 11, name: null },
      isMovie: false,
    })
    expect(heading.kicker).toBe('Tsuki no Archive')
    expect(heading.heading).toBe('Episódio 12')
    expect(heading.documentTitle).toBe('Tsuki no Archive T2 E12')
    expect(heading.spokenLabel).toBe('Temporada 2, episódio 12')
    expect(heading.trackTitle).toBe('Tsuki no Archive · Temporada 2 · Episódio 12')
    expect(heading.trackSubtitle).toBe('Tsuki no Archive')
  })
  test('without any name nothing leaks either', () => {
    const heading = describeHeading({
      rawTitle: '   ',
      subtitle: '   ',
      seriesTitle: '   ',
      place: { seasonIndex: 0, index: 2, name: 'Ato' },
      isMovie: false,
    })
    expect(heading.kicker).toBeNull()
    expect(heading.documentTitle).toBe('T1 E3: Ato')
    expect(heading.trackTitle).toBeNull()
  })
})

describe('series matching', () => {
  test('audio suffixes are ignored as a second choice and the exact name comes first', () => {
    const hits = [
      { id: 'dub', name: 'Kasumi (Dublado)', image: null, kind: 'Anime' },
      { id: 'plain', name: 'Kasumi', image: null, kind: 'Anime' },
      { id: 'movie', name: 'Kasumi (Dublado)', image: null, kind: 'Filme' },
    ]
    expect(matchingSeries('Kasumi', hits).map((hit) => hit.id)).toEqual(['plain', 'dub'])
  })
  test('a lower-case cover name is shown with title case', () => {
    expect(displayName('tsuki no archive')).toBe('Tsuki no Archive')
    expect(displayName('Cinderwake (Dublado)')).toBe('Cinderwake (Dublado)')
  })
  test('a name can come from the cover file', () => {
    expect(nameFromCover('https://x.test/public/upload/cover/tsuki-no-archive.webp')).toBe('tsuki no archive')
    expect(nameFromCover('https://x.test/a/12.png?v=1')).toBeNull()
    expect(nameFromCover(null)).toBeNull()
    expect(nameFromCover('data:image/svg+xml,%3Csvg%3E')).toBeNull()
  })
  test('candidate names come in trust order, without placeholders or repeats', () => {
    expect(
      candidateNames({
        hint: 'Tsuki no Archive',
        parsed: null,
        subtitle: '   ',
        cover: 'https://x.test/cover/tsuki-no-archive.webp',
      }),
    ).toEqual(['Tsuki no Archive'])
    expect(
      candidateNames({
        hint: null,
        parsed: 'Cinderwake',
        subtitle: 'CINDERWAKE',
        cover: '/c/cinderwake-x.jpg',
      }),
    ).toEqual(['Cinderwake', 'cinderwake x'])
  })
  test('folds case and accents', () => {
    expect(foldName('  Ação  Total ')).toBe('acao total')
  })
  test('accepts only exact names and never movies', () => {
    const hits = [
      { id: 'a', name: 'Cinderwake', image: null, kind: 'Anime' },
      { id: 'b', name: 'Cinderwake (Dublado)', image: null, kind: 'Anime' },
      { id: 'c', name: 'CINDERWAKE', image: null, kind: 'Filme' },
      { id: 'd', name: 'cinderwake', image: null, kind: 'Anime' },
    ]
    expect(exactMatches('Cinderwake', hits)).toEqual(['a', 'd'])
    expect(exactMatches('', hits)).toEqual([])
  })
  test('episode must be in the loaded title', () => {
    const title = { seasons: [{ name: 's', episodes: [{ id: 'e1' }] }] } as unknown as Title
    expect(containsEpisode(title, 'e1')).toBe(true)
    expect(containsEpisode(title, 'e2')).toBe(false)
  })
  test('the device map is bounded and keeps the newest', () => {
    let map = {}
    for (let n = 0; n < 5; n += 1) map = rememberSeries(map, `Série ${n}`, `id${n}`, 3)
    expect(Object.values(map)).toEqual(['id2', 'id3', 'id4'])
    expect(Object.values(rememberSeries(map, 'série 2', 'new', 3))).toEqual(['id3', 'id4', 'new'])
    expect(sanitizeSeriesMap({ a: 'x', b: 3 })).toEqual({ a: 'x' })
    expect(sanitizeSeriesMap(null)).toEqual({})
  })
})

describe('up next countdown', () => {
  test('runs only once the video ended', () => {
    const base = { nextOn: true, autoplay: true, ended: false, leaving: false }
    expect(countdownRunning(base)).toBe(false)
    expect(countdownRunning({ ...base, ended: true })).toBe(true)
    expect(countdownRunning({ ...base, ended: true, autoplay: false })).toBe(false)
    expect(countdownRunning({ ...base, ended: true, leaving: true })).toBe(false)
  })
})

describe('spoken episode code', () => {
  test('the short code is read in full and anything else passes through', () => {
    expect(spokenCode('T1 E102')).toBe('Temporada 1, episódio 102')
    expect(spokenCode('Especial')).toBe('Especial')
    expect(spokenCode(null)).toBeNull()
  })
})
