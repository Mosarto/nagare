import { err, ok } from '../../src/models/either'
import { VideoKind } from '../../src/models/player'
import { ProviderFailureKind } from '../../src/models/provider'
import { stubProvider } from './stub-provider'

export const VIDEO_HOST = 'video.test'
export const VIDEO = new Uint8Array(1000).map((_, i) => i % 256)
export const IFRAME_URL = 'https://player.example.test/embed/1'

export function fakeVideo() {
  const state = { signature: 'sig-1', down: false, resolves: 0, hits: 0 }

  const provider = stubProvider({
    video: async (key) => {
      if (key === 'iframe') return ok({ kind: VideoKind.Iframe, url: IFRAME_URL })
      if (key !== 'direct') return err({ kind: ProviderFailureKind.NotFound })
      state.resolves++
      return ok({
        kind: VideoKind.Direct,
        url: `https://cdn.${VIDEO_HOST}/movie.mp4?sig=${state.signature}`,
        headers: { Referer: 'https://origin.example.test/' },
      })
    },
  })

  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    state.hits++
    const url = new URL(input instanceof Request ? input.url : input)
    const headers = new Headers(init?.headers)
    if (
      state.down ||
      url.searchParams.get('sig') !== state.signature ||
      headers.get('referer') !== 'https://origin.example.test/'
    )
      return new Response('expired', { status: 403 })
    const match = /bytes=(\d+)-(\d*)/.exec(headers.get('range') ?? '')
    if (!match)
      return new Response(VIDEO, { headers: { 'content-type': 'video/mp4', 'accept-ranges': 'bytes' } })
    const start = Number(match[1])
    const end = match[2] ? Math.min(Number(match[2]), VIDEO.length - 1) : VIDEO.length - 1
    if (start >= VIDEO.length)
      return new Response(null, { status: 416, headers: { 'content-range': `bytes */${VIDEO.length}` } })
    return new Response(VIDEO.slice(start, end + 1), {
      status: 206,
      headers: {
        'content-type': 'video/mp4',
        'content-range': `bytes ${start}-${end}/${VIDEO.length}`,
        'accept-ranges': 'bytes',
        'x-origin-secret': 'must-not-leak',
      },
    })
  }) as typeof fetch

  return { provider, fetch: fetchImpl, state }
}
