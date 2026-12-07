import { describe, expect, test } from 'bun:test'
import { resolveSeries } from '../../src/controllers/series-resolver'
import type { SearchResult, Title } from '../../src/models/content'
import { err, ok } from '../../src/models/either'
import { FailureKind, failure } from '../../src/models/failure'
import { memoryStorage } from '../support/fakes'

const title = (id: string, episodes: string[]): Title => ({
  id,
  provider: 'p',
  title: id,
  subtitle: null,
  cover: null,
  synopsis: null,
  info: {},
  genres: [],
  seasons: [{ name: 's', episodes: episodes.map((e) => ({ id: e, title: null, name: null, thumb: null })) }],
  players: [],
})

const origin = {
  episodeId: 'ep-9',
  rawTitle: 'Cinderwake | Temporada 1 - Episódio 9',
  subtitle: 'CINDERWAKE',
}

function deps(hits: SearchResult['items'], titles: Record<string, Title>) {
  const calls: string[] = []
  return {
    calls,
    deps: {
      search: async (query: string) => {
        calls.push(`search:${query}`)
        return ok({ provider: 'p', items: hits })
      },
      title: async (id: string) => {
        calls.push(`title:${id}`)
        return titles[id] ? ok(titles[id]) : err(failure(FailureKind.NotFound))
      },
    },
  }
}

const hit = (id: string, name: string, kind = 'Anime') => ({ id, name, image: null, kind })

describe('resolveSeries', () => {
  test('searches once, loads once and remembers the mapping', async () => {
    const storage = memoryStorage()
    const run = deps([hit('b-dub', 'Cinderwake (Dublado)'), hit('b', 'Cinderwake')], {
      b: title('b', ['ep-9']),
    })
    const result = await resolveSeries(origin, run.deps, { storage })
    expect(result).toEqual({ ok: true, value: { id: 'b', name: 'Cinderwake' } })
    expect(run.calls).toEqual(['search:Cinderwake', 'title:b'])
    expect(storage.read('seriesMap')).toEqual({ cinderwake: 'b' })
  })

  test('a cached mapping costs one request and no search', async () => {
    const storage = memoryStorage({ seriesMap: { cinderwake: 'b' } })
    const run = deps([], { b: title('b', ['ep-9']) })
    expect(await resolveSeries(origin, run.deps, { storage })).toEqual({
      ok: true,
      value: { id: 'b', name: 'Cinderwake' },
    })
    expect(run.calls).toEqual(['title:b'])
  })

  test('a stale cache entry falls back to search', async () => {
    const storage = memoryStorage({ seriesMap: { cinderwake: 'old' } })
    const run = deps([hit('b', 'Cinderwake')], { old: title('old', ['x']), b: title('b', ['ep-9']) })
    expect(await resolveSeries(origin, run.deps, { storage })).toEqual({
      ok: true,
      value: { id: 'b', name: 'Cinderwake' },
    })
  })

  test('no exact name or no episode inside gives null', async () => {
    const storage = memoryStorage()
    const none = deps([hit('x', 'Cinderwake Movie')], {})
    expect(await resolveSeries(origin, none.deps, { storage })).toEqual({ ok: true, value: null })
    const other = deps([hit('b', 'Cinderwake')], { b: title('b', ['ep-1']) })
    expect(await resolveSeries(origin, other.deps, { storage })).toEqual({ ok: true, value: null })
    expect(storage.read('seriesMap')).toBeNull()
  })

  test('a failing search is a failure', async () => {
    const storage = memoryStorage()
    const result = await resolveSeries(
      origin,
      {
        search: async () => err(failure(FailureKind.Offline)),
        title: async () => err(failure(FailureKind.Offline)),
      },
      { storage },
    )
    expect(result.ok).toBe(false)
  })

  test('a blank title is skipped and the card name is searched first', async () => {
    const storage = memoryStorage()
    const run = deps([hit('m', 'Tsuki no Archive')], { m: title('m', ['ep-9']) })
    const result = await resolveSeries(
      {
        episodeId: 'ep-9',
        rawTitle: '   ',
        subtitle: '   ',
        hintName: 'Tsuki no Archive',
        cover: 'https://x.test/cover/other-name.webp',
      },
      run.deps,
      { storage },
    )
    expect(result).toEqual({ ok: true, value: { id: 'm', name: 'Tsuki no Archive' } })
    expect(run.calls).toEqual(['search:Tsuki no Archive', 'title:m'])
  })

  test('with no name at all the cover file name is tried and verified', async () => {
    const run = deps([hit('m-dub', 'Tsuki no Archive (Dublado)')], { 'm-dub': title('m-dub', ['ep-9']) })
    const result = await resolveSeries(
      {
        episodeId: 'ep-9',
        rawTitle: '   ',
        subtitle: null,
        cover: 'https://x.test/cover/tsuki-no-archive.webp',
      },
      run.deps,
      { storage: memoryStorage() },
    )
    expect(result).toEqual({
      ok: true,
      value: { id: 'm-dub', name: 'Tsuki no Archive (Dublado)' },
    })
    expect(run.calls).toEqual(['search:tsuki no archive', 'title:m-dub'])
  })

  test('a series that does not hold the episode is never accepted from the cover name', async () => {
    const run = deps([hit('x', 'Tsuki no Archive')], { x: title('x', ['ep-1']) })
    const result = await resolveSeries(
      { episodeId: 'ep-9', rawTitle: null, subtitle: null, cover: '/c/tsuki-no-archive.webp' },
      run.deps,
      { storage: memoryStorage() },
    )
    expect(result).toEqual({ ok: true, value: null })
  })

  test('a blank title alone costs no request', async () => {
    const run = deps([], {})
    const result = await resolveSeries({ episodeId: 'ep-9', rawTitle: '   ', subtitle: null }, run.deps, {
      storage: memoryStorage(),
    })
    expect(result).toEqual({ ok: true, value: null })
    expect(run.calls).toEqual([])
  })
})
