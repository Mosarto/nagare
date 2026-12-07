import { describe, expect, mock, test } from 'bun:test'
import { createDemoProvider } from '../../../src/gateways/http-client/demo'
import { builtInOrigin, type DemoOrigin } from '../../../src/gateways/http-client/demo-catalogue'
import { err } from '../../../src/models/either'
import type { ProviderFailure } from '../../../src/models/provider'
import { TestClock } from '../../support/harness'

const bouncer = {
  maxConcurrent: 2,
  minIntervalMs: 0,
  maxQueue: 10,
  failureThreshold: 5,
  cooldownMs: 1000,
  maxCooldownMs: 1000,
}
const provider = (origin?: DemoOrigin) => createDemoProvider({ bouncer }, new TestClock(), origin)
const answering = (status: number, body = '') => mock<DemoOrigin>(async () => ({ status, body }))
const fail = (failure: ProviderFailure) => err<ProviderFailure>(failure)

describe('the failure model', () => {
  test('404 from the origin is not-found', async () => {
    const demo = provider(answering(404))
    expect(await demo.title('anything')).toEqual(fail({ kind: 'not-found' }))
    expect(await demo.video('anything-player-1')).toEqual(fail({ kind: 'not-found' }))
  })

  test('5xx and network errors are unavailable, with a wait', async () => {
    expect(await provider(answering(503)).home()).toEqual(
      fail({ kind: 'unavailable', retryAfterSec: 30, reason: 'demo origin answered 503' }),
    )
    const unreachable = provider(async () => {
      throw new Error('refused')
    })
    expect(await unreachable.home()).toEqual(
      fail({ kind: 'unavailable', retryAfterSec: 15, reason: 'demo origin unreachable' }),
    )
  })

  test('any other status, or a body that cannot be read, is failed', async () => {
    expect(await provider(answering(302)).search('x')).toEqual(
      fail({ kind: 'failed', reason: 'demo origin answered 302 for /search?q=x' }),
    )
    expect(await provider(answering(200, '<html>')).catalog('animes', 2)).toEqual(
      fail({ kind: 'failed', reason: 'demo origin sent an unreadable body for /catalog/series?page=2' }),
    )
  })

  test('an error that is not a known failure (a bug) stays an exception', async () => {
    const broken = createDemoProvider({ bouncer }, new TestClock(), async () => ({
      status: 200,
      get body(): string {
        throw new TypeError('bug')
      },
    }))
    await expect(broken.home()).rejects.toThrow(TypeError)
  })

  test('an embed address that is not allowed is failed, never an iframe', async () => {
    const origin = answering(200, JSON.stringify({ embed: 'http://player.example.test/x' }))
    expect(await provider(origin).video('a-player-1')).toEqual(
      fail({ kind: 'failed', reason: 'player a-player-1: the embed address is not allowed' }),
    )
  })
})

describe('keys', () => {
  test('a key out of the format of the provider never reaches the origin', async () => {
    const origin = answering(200)
    const demo = provider(origin)
    const notFound = fail({ kind: 'not-found' })
    expect(await demo.title('../admin')).toEqual(notFound)
    expect(await demo.title('a'.repeat(121))).toEqual(notFound)
    expect(await demo.category('Action', 1)).toEqual(notFound)
    expect(await demo.video('1; DROP')).toEqual(notFound)
    expect(origin).not.toHaveBeenCalled()
  })

  test('the query of a search is encoded', async () => {
    const origin = answering(200, '{"results":[]}')
    await provider(origin).search('a&b=c')
    expect(origin).toHaveBeenCalledWith('/search?q=a%26b%3Dc')
  })
})

describe('health', () => {
  test('reports the circuit of its own bouncer', () => {
    expect(provider().health()).toEqual({ state: 'closed', active: 0, queued: 0, retryAfterSec: 0 })
  })
})

describe('the built-in origin', () => {
  const get = async (path: string) => {
    const res = await builtInOrigin(path)
    return { status: res.status, body: res.status === 200 ? JSON.parse(res.body) : null }
  }

  test('it serves 12 titles in several genres: 9 series and 3 movies', async () => {
    const series = [(await get('/catalog/series?page=1')).body, (await get('/catalog/series?page=2')).body]
    const movies = (await get('/catalog/movies')).body
    expect(series.flatMap((page) => page.entries)).toHaveLength(9)
    expect(movies.entries).toHaveLength(3)
    const genres = new Set(
      [...series.flatMap((page) => page.entries), ...movies.entries].flatMap((entry) =>
        entry.genres.map((genre: { slug: string }) => genre.slug),
      ),
    )
    expect(genres.size).toBeGreaterThanOrEqual(8)
  })

  test('unknown sections, catalogs, genres, titles and players are 404', async () => {
    for (const path of [
      '/nope',
      '/',
      '/catalog/other',
      '/genres/nope',
      '/genres/constructor',
      '/catalog/series?page=0',
      '/catalog/series?page=3',
      '/catalog/movies?page=2',
      '/genres/acao?page=9',
      '/catalog/series?page=x',
      '/titles/nope',
      '/players/nope',
      '/players/x-player-1',
    ])
      expect((await get(path)).status).toBe(404)
  })

  test('a series has no player of its own; its episodes and the movies do', async () => {
    expect((await get('/players/lanternfish-harbor-player-1')).status).toBe(404)
    expect((await get('/players/lanternfish-harbor-s2e3-player-1')).body).toEqual({
      embed: '/demo-player.html',
    })
    expect((await get('/players/night-bus-to-nowhere-player-1')).status).toBe(200)
  })

  test('every episode of every series resolves to its own title', async () => {
    for (const series of (await get('/catalog/series?page=1')).body.entries) {
      const title = (await get(`/titles/${series.slug}`)).body
      for (const season of title.seasons)
        for (const episode of season.episodes) expect((await get(`/titles/${episode.slug}`)).status).toBe(200)
    }
  })
})
