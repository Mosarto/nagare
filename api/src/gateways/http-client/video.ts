import { err, ok } from '../../models/either'
import type { DirectVideo, VideoRequest, VideoResponse } from '../../models/player'
import { ProviderFailureKind, type ProviderOutcome } from '../../models/provider'

export interface VideoClient {
  userAgent: string
  headersTimeoutMs: number
  allowedHosts: readonly string[]
  fetch: typeof fetch
}

const PASSTHROUGH = [
  'content-type',
  'content-length',
  'content-range',
  'accept-ranges',
  'last-modified',
  'etag',
]

export async function fetchVideo(
  source: DirectVideo,
  { range, ifRange, signal }: VideoRequest,
  client: VideoClient,
): Promise<ProviderOutcome<VideoResponse>> {
  const headersTimeout = new AbortController()
  const timer = setTimeout(() => headersTimeout.abort(), client.headersTimeoutMs)
  try {
    let url = source.url
    let res: Response
    for (let hop = 0; ; hop++) {
      if (!isAllowed(url, client.allowedHosts))
        return err({ kind: ProviderFailureKind.Failed, reason: `video host not allowed: ${hostOf(url)}` })
      res = await client.fetch(url, {
        redirect: 'manual',
        signal: signal ? AbortSignal.any([signal, headersTimeout.signal]) : headersTimeout.signal,
        headers: {
          ...source.headers,
          'User-Agent': client.userAgent,
          'Accept-Encoding': 'identity',
          ...(range ? { Range: range } : {}),
          ...(range && ifRange ? { 'If-Range': ifRange } : {}),
        },
      })
      const location = res.headers.get('location')
      if (res.status < 300 || res.status >= 400 || !location || hop === MAX_REDIRECTS) break
      await res.body?.cancel()
      url = URL.canParse(location, url) ? new URL(location, url).href : ''
    }
    const headers: Record<string, string> = {}
    for (const name of PASSTHROUGH) {
      const value = res.headers.get(name)
      if (value) headers[name] = value
    }
    return ok({ status: res.status, headers, body: res.body })
  } catch {
    return err({
      kind: ProviderFailureKind.Unavailable,
      retryAfterSec: 10,
      reason: 'video origin unreachable',
    })
  } finally {
    clearTimeout(timer)
  }
}

const MAX_REDIRECTS = 3
const hostOf = (url: string) => (URL.canParse(url) ? new URL(url).hostname : 'invalid url')

function isAllowed(url: string, allowedHosts: readonly string[]): boolean {
  if (!URL.canParse(url)) return false
  const { protocol, hostname } = new URL(url)
  return (
    protocol === 'https:' &&
    allowedHosts.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`))
  )
}

export async function discardVideo(response: VideoResponse): Promise<void> {
  await response.body?.cancel()
}
