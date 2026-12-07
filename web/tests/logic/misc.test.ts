import { describe, expect, test } from 'bun:test'
import { normalizeHex, primaryOrDefault } from '../../src/logic/color'
import { credentialsProblems, normalizeCredentials } from '../../src/logic/credentials'
import { clampPage, pageWindow } from '../../src/logic/pagination'
import { isSearchable, normalizeQuery } from '../../src/logic/search'
import { allEpisodes, firstEpisode, hasPlayers, neighbourEpisodes, titleKind } from '../../src/logic/title'
import { type Title, TitleKind } from '../../src/models/content'
import { DEFAULT_PRIMARY } from '../../src/models/theme'
import { CredentialsProblem } from '../../src/models/user'

const episode = (id: string) => ({ id, title: id, name: null, thumb: null })
const title = (overrides: Partial<Title> = {}): Title => ({
  id: 't',
  provider: 'p',
  title: 'T',
  subtitle: null,
  cover: null,
  synopsis: null,
  info: {},
  genres: [],
  seasons: [],
  players: [],
  ...overrides,
})

describe('color', () => {
  test('hex colours are normalized to six lowercase digits', () => {
    expect(normalizeHex(' #ABCDEF ')).toBe('#abcdef')
    expect(normalizeHex('#fa0')).toBe('#ffaa00')
    expect(normalizeHex('red')).toBeNull()
    expect(normalizeHex('#12345')).toBeNull()
  })

  test('a missing or broken stored colour falls back to the default', () => {
    expect(primaryOrDefault(null)).toBe(DEFAULT_PRIMARY)
    expect(primaryOrDefault('nope')).toBe(DEFAULT_PRIMARY)
    expect(primaryOrDefault('#112233')).toBe('#112233')
  })
})

describe('credentials', () => {
  test('the email is trimmed and lowercased but the password is kept as typed', () => {
    expect(normalizeCredentials({ email: ' Ana@Example.COM ', password: ' pw ' })).toEqual({
      email: 'ana@example.com',
      password: ' pw ',
    })
  })

  test('each invalid field is reported', () => {
    expect(credentialsProblems({ email: 'ana@example.com', password: '12345678' })).toEqual([])
    expect(credentialsProblems({ email: 'ana', password: '1234567' })).toEqual([
      CredentialsProblem.Email,
      CredentialsProblem.PasswordLength,
    ])
    expect(credentialsProblems({ email: 'a@b.co', password: 'x'.repeat(129) })).toEqual([
      CredentialsProblem.PasswordLength,
    ])
  })
})

describe('pagination', () => {
  test('pages are clamped into range', () => {
    expect(clampPage(0, 5)).toBe(1)
    expect(clampPage(9, 5)).toBe(5)
    expect(clampPage(Number.NaN, 5)).toBe(1)
    expect(clampPage(3, 0)).toBe(1)
  })

  test('the window shows the ends and the neighbours with gaps between', () => {
    expect(pageWindow(1, 1)).toEqual([1])
    expect(pageWindow(1, 3)).toEqual([1, 2, 3])
    expect(pageWindow(10, 20)).toEqual([1, 'gap', 9, 10, 11, 'gap', 20])
    expect(pageWindow(3, 20)).toEqual([1, 2, 3, 4, 'gap', 20])
  })
})

describe('search', () => {
  test('whitespace is collapsed and the length limits apply', () => {
    expect(normalizeQuery('  tide   caller ')).toBe('tide caller')
    expect(isSearchable('a')).toBe(false)
    expect(isSearchable('ab')).toBe(true)
    expect(isSearchable('x'.repeat(101))).toBe(false)
  })
})

describe('title', () => {
  const series = title({
    seasons: [
      { name: 'S1', episodes: [episode('e1'), episode('e2')] },
      { name: 'S2', episodes: [episode('e3')] },
    ],
  })

  test('a title with seasons is a series, otherwise it is playable', () => {
    expect(titleKind(series)).toBe(TitleKind.Series)
    expect(titleKind(title())).toBe(TitleKind.Playable)
    expect(hasPlayers(title({ players: [{ id: 'p', name: 'x' }] }))).toBe(true)
    expect(hasPlayers(title())).toBe(false)
  })

  test('episodes are flattened in order and the first one is found', () => {
    expect(allEpisodes(series).map((e) => e.id)).toEqual(['e1', 'e2', 'e3'])
    expect(firstEpisode(series)?.id).toBe('e1')
    expect(firstEpisode(title())).toBeNull()
  })

  test('neighbours cross season boundaries and unknown ids have none', () => {
    expect(neighbourEpisodes(series, 'e2')).toMatchObject({ previous: { id: 'e1' }, next: { id: 'e3' } })
    expect(neighbourEpisodes(series, 'e1').previous).toBeNull()
    expect(neighbourEpisodes(series, 'zzz')).toEqual({ previous: null, next: null })
  })
})
