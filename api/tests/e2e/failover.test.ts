import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { err, ok } from '../../src/models/either'
import { type ContentProvider, ProviderFailureKind } from '../../src/models/provider'
import { fakeOrigin } from '../support/fake-origin'
import { startApi } from '../support/harness'
import { stubProvider } from '../support/stub-provider'

const ref = (key: string) => ({ provider: 'backup' as never, key })
const backup: ContentProvider = stubProvider({
  home: async () => ok({ slides: [], sections: [{ title: 'From the backup', items: [] }] }),
  search: async () => ok([{ ref: ref('kitewind'), name: 'Kitewind', image: null, kind: 'Anime' }]),
  catalog: async () => err({ kind: ProviderFailureKind.Failed, reason: 'backup changed its html' }),
  title: async (key) =>
    key === 'kitewind'
      ? ok({
          ref: ref('kitewind'),
          title: 'Kitewind',
          subtitle: null,
          cover: null,
          synopsis: null,
          info: {},
          genres: [],
          seasons: [],
          players: [{ ref: ref('p1'), name: 'HD' }],
        })
      : err({ kind: ProviderFailureKind.NotFound }),
  video: async () => ok({ kind: 'iframe', url: 'https://player.example.test/backup' }),
})

const fake = fakeOrigin()
const api = startApi({
  env: { UPSTREAM_COOLDOWN_MS: '30000' },
  origin: fake.origin,
  providers: { backup },
})

let token = ''
beforeAll(async () => {
  token = (await api.signup()).accessToken
})
afterAll(() => api.stop())
const get = (path: string) => api.call(path, { token })

describe('several providers', () => {
  test('the first one in the order answers while it is up', async () => {
    expect((await (await get('/v1/home')).json()).provider).toBe('demo')
  })

  test('the id picks the provider: title and player from the backup, in the same shape', async () => {
    const title = await (await get('/v1/titles/backup:kitewind')).json()
    expect(title).toMatchObject({
      id: 'backup:kitewind',
      provider: 'backup',
      players: [{ id: 'backup:p1', name: 'HD' }],
    })
    expect(await (await get('/v1/players/backup:p1')).json()).toEqual({
      type: 'iframe',
      iframeUrl: 'https://player.example.test/backup',
    })
    expect((await get('/v1/titles/backup:missing')).status).toBe(404)
  })

  test('the first provider down: listings and search move to the backup and the response says who answered', async () => {
    fake.state.failure = 500
    const search = await (await get('/v1/search?q=kitewind')).json()
    expect(search).toEqual({
      provider: 'backup',
      items: [{ id: 'backup:kitewind', name: 'Kitewind', image: null, kind: 'Anime' }],
    })
    expect(api.logs.some((l) => l.msg === 'provider did not answer, trying the next one')).toBe(true)
  })

  test('the stale cache of the first provider still beats switching provider', async () => {
    fake.state.failure = null
    expect((await get('/v1/home')).status).toBe(200)
    fake.state.failure = 500
    api.clock.advance(6 * 60_000)
    expect((await (await get('/v1/home')).json()).provider).toBe('demo')
  })

  test('all failed: unavailable wins (worth retrying), with a Retry-After', async () => {
    const res = await get('/v1/catalog/animes')
    expect(res.status).toBe(503)
    expect(Number(res.headers.get('retry-after'))).toBeGreaterThan(0)
  })

  test('one did not find it and the other is down: 503, not 404', async () => {
    expect((await get('/v1/categories/acao')).status).toBe(503)
  })

  test('a title of the unavailable provider does not switch provider: the key only means something to it', async () => {
    expect((await get('/v1/titles/demo:ember-courier')).status).toBe(503)
  })

  test('readiness lists each provider', async () => {
    const ready = await (await api.call('/health/ready')).json()
    expect(ready.providers).toMatchObject({ demo: { state: 'open' }, backup: { state: 'closed' } })
  })
})
