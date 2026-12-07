import { describe, expect, mock, test } from 'bun:test'
import { discardVideo, fetchVideo, type VideoClient } from '../../../src/gateways/http-client/video'
import { err } from '../../../src/models/either'
import type { DirectVideo } from '../../../src/models/player'

const source: DirectVideo = {
  kind: 'direct',
  url: 'https://cdn.x/a.mp4',
  headers: { Referer: 'https://site/' },
}
const noRange = { range: null, ifRange: null }
const client = (fetchImpl: unknown, headersTimeoutMs = 1000): VideoClient => ({
  userAgent: 'ua',
  headersTimeoutMs,
  allowedHosts: ['cdn.x'],
  fetch: fetchImpl as typeof fetch,
})

describe('fetchVideo', () => {
  test('a redirect is followed by hand and every hop goes through the allowlist', async () => {
    const to = (location: string) => new Response(null, { status: 302, headers: { location } })
    const hops: Record<string, Response> = {
      'https://cdn.x/a.mp4': to('https://rr2.cdn.x/b.mp4'),
      'https://rr2.cdn.x/b.mp4': to('/c.mp4'),
      'https://rr2.cdn.x/c.mp4': new Response('video'),
      'https://cdn.x/ssrf.mp4': to('http://169.254.169.254/latest/meta-data'),
      'https://cdn.x/loop.mp4': to('https://cdn.x/loop.mp4'),
      'https://cdn.x/broken.mp4': to('https://['),
    }
    const fetchImpl = mock(async (url: string, init?: RequestInit) => {
      expect(init?.redirect).toBe('manual')
      return (hops[url] as Response).clone()
    })
    const at = (url: string) => fetchVideo({ ...source, url }, noRange, client(fetchImpl))
    expect(await at('https://cdn.x/a.mp4')).toMatchObject({ ok: true, value: { status: 200 } })
    expect(await at('https://cdn.x/ssrf.mp4')).toEqual(
      err({ kind: 'failed', reason: 'video host not allowed: 169.254.169.254' }),
    )
    expect(await at('https://cdn.x/broken.mp4')).toMatchObject({ error: { kind: 'failed' } })
    fetchImpl.mockClear()
    expect(await at('https://cdn.x/loop.mp4')).toMatchObject({ ok: true, value: { status: 302 } })
    expect(fetchImpl).toHaveBeenCalledTimes(4)
  })

  test('an origin that does not answer the headers in time → unavailable', async () => {
    const hang = (_: unknown, init?: RequestInit) =>
      new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('abortado'))))
    expect(await fetchVideo(source, noRange, client(hang, 10))).toEqual(
      err({ kind: 'unavailable', retryAfterSec: 10, reason: 'video origin unreachable' }),
    )
  })

  test('sends the headers of the provider, asks for no compression and passes on Range + If-Range', async () => {
    const fetchImpl = mock(async () => new Response('ok', { headers: { etag: '"v1"', 'set-cookie': 'a=1' } }))
    const res = await fetchVideo(source, { range: 'bytes=0-1', ifRange: '"v1"' }, client(fetchImpl))
    const init = (fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1]
    expect(init.headers).toEqual({
      Referer: 'https://site/',
      'User-Agent': 'ua',
      'Accept-Encoding': 'identity',
      Range: 'bytes=0-1',
      'If-Range': '"v1"',
    })
    expect(res).toMatchObject({ ok: true, value: { status: 200, headers: { etag: '"v1"' } } })
    if (res.ok) {
      expect(res.value.headers['set-cookie']).toBeUndefined()
      await discardVideo(res.value)
    }
    await discardVideo({ status: 204, headers: {}, body: null })
  })

  test('passes on the cancellation of the client', async () => {
    const fetchImpl = mock(async (_: string, init?: RequestInit) => {
      expect(init?.signal?.aborted).toBe(true)
      return new Response('ok')
    })
    const gone = AbortSignal.abort()
    await fetchVideo(source, { ...noRange, signal: gone }, client(fetchImpl))
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  test('SSRF: only https on an allowlisted domain (or a subdomain of it)', async () => {
    const fetchImpl = mock(async () => new Response('ok'))
    const at = (url: string) => fetchVideo({ ...source, url }, noRange, client(fetchImpl))
    for (const url of [
      'http://cdn.x/a.mp4',
      'https://169.254.169.254/latest/meta-data',
      'https://cdn.x.evil.com/a.mp4',
    ]) {
      expect(await at(url)).toMatchObject({ error: { kind: 'failed' } })
    }
    expect(await at('/relativo.mp4')).toEqual(
      err({ kind: 'failed', reason: 'video host not allowed: invalid url' }),
    )
    expect(await at('https://rr1.cdn.x/a.mp4')).toMatchObject({ ok: true })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })
})
