import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { issueStreamToken } from '../../src/gateways/token/jwt'
import type { Provider } from '../../src/models/provider'
import { fakeVideo, IFRAME_URL, VIDEO, VIDEO_HOST } from '../support/fake-video'
import { startApi } from '../support/harness'

const media = fakeVideo()
const api = startApi({
  env: { VIDEO_HOSTS: VIDEO_HOST },
  fetch: media.fetch,
  providers: { media: media.provider },
})
const MEDIA = 'media' as Provider
let token = ''
beforeAll(async () => {
  token = (await api.signup()).accessToken
})
afterAll(() => api.stop())

const open = async (id: string) => {
  const res = await api.call(`/v1/players/media:${id}`, { token })
  return { res, body: await res.json() }
}
const stream = (url: string, range = 'bytes=10-19') => api.call(url, { headers: { range } })
const bytes = async (res: Response) => new Uint8Array(await res.arrayBuffer())

describe('opening a player', () => {
  test('direct video: a fixed address with a stream token, without HTTP cache, and no origin address', async () => {
    const { res, body } = await open('direct')
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(body).toMatchObject({ type: 'direct', expiresIn: 21_600 })
    expect(body.streamUrl).toMatch(/^\/v1\/stream\/media:direct\?t=/)
    expect(JSON.stringify(body)).not.toContain(VIDEO_HOST)
  })

  test('iframe', async () => {
    expect((await open('iframe')).body).toEqual({ type: 'iframe', iframeUrl: IFRAME_URL })
  })

  test('the demo provider opens its placeholder page as an iframe', async () => {
    const res = await api.call('/v1/players/demo:lanternfish-harbor-s1e1-player-1')
    expect(await res.json()).toEqual({ type: 'iframe', iframeUrl: '/demo-player.html' })
  })

  test('unknown player is 404', async () => {
    expect((await open('missing')).res.status).toBe(404)
    expect((await api.call('/v1/players/demo:lanternfish-harbor-player-1')).status).toBe(404)
  })
})

describe('stream', () => {
  test('Range works, only the needed headers pass through and the origin headers are sent', async () => {
    const { body } = await open('direct')
    const res = await stream(body.streamUrl)
    expect(res.status).toBe(206)
    expect(res.headers.get('content-range')).toBe('bytes 10-19/1000')
    expect(res.headers.get('x-origin-secret')).toBeNull()
    expect(res.headers.get('cache-control')).toBe('private, no-transform')
    expect(await bytes(res)).toEqual(VIDEO.slice(10, 20))
  })

  test('without Range returns the whole file; a Range past the end is 416, passed through', async () => {
    const { body } = await open('direct')
    expect((await (await stream(body.streamUrl, '')).arrayBuffer()).byteLength).toBe(1000)
    expect((await stream(body.streamUrl, 'bytes=5000-')).status).toBe(416)
  })

  test('the link expired: it renews on its own and the video goes on', async () => {
    const { body } = await open('direct')
    await stream(body.streamUrl)
    media.state.signature = 'sig-2'
    api.clock.advance(60_000)
    const before = media.state.resolves
    const res = await stream(body.streamUrl, 'bytes=500-509')
    expect(res.status).toBe(206)
    expect(await bytes(res)).toEqual(VIDEO.slice(500, 510))
    expect(media.state.resolves).toBe(before + 1)
  })

  test('several Range requests with the expired link renew only once', async () => {
    const { body } = await open('direct')
    await stream(body.streamUrl)
    media.state.signature = 'sig-3'
    api.clock.advance(60_000)
    const before = media.state.resolves
    const results = await Promise.all(
      [0, 100, 200, 300].map((at) => stream(body.streamUrl, `bytes=${at}-${at + 9}`)),
    )
    expect(results.map((r) => r.status)).toEqual([206, 206, 206, 206])
    expect(media.state.resolves).toBe(before + 1)
  })

  test('a freshly resolved link that fails is not renewed again: 502 without a new resolution', async () => {
    const { body } = await open('direct')
    api.components.cache.delete(`${MEDIA}:video:direct`)
    media.state.down = true
    const before = media.state.resolves
    expect((await stream(body.streamUrl)).status).toBe(502)
    expect(media.state.resolves).toBe(before + 1)
    media.state.down = false
  })

  test('the old link failed, was renewed, and the new one failed too: 502 after a single renewal', async () => {
    const { body } = await open('direct')
    await stream(body.streamUrl)
    api.clock.advance(60_000)
    media.state.down = true
    const before = media.state.resolves
    expect((await stream(body.streamUrl)).status).toBe(502)
    expect(media.state.resolves).toBe(before + 1)
    media.state.down = false
  })

  test('stream token: missing, invalid and from another player', async () => {
    const { body } = await open('direct')
    expect((await stream('/v1/stream/media:direct')).status).toBe(400)
    expect((await stream(`/v1/stream/media:direct?t=${'x'.repeat(40)}`)).status).toBe(401)
    expect((await stream(body.streamUrl.replace(':direct', ':iframe'))).status).toBe(401)
  })

  test('a player without a direct video is 404 on the stream route', async () => {
    const grant = await issueStreamToken({ provider: MEDIA, key: 'iframe' }, api.components.tokens)
    expect((await stream(`/v1/stream/media:iframe?t=${grant.token}`)).status).toBe(404)
  })

  test('player id without a provider is 400; an unknown provider is 404', async () => {
    expect((await api.call('/v1/players/abc', { token })).status).toBe(400)
    expect((await api.call('/v1/players/other:1', { token })).status).toBe(404)
  })
})
