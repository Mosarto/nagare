import { Elysia } from 'elysia'
import type { Components } from '../../components'
import type { BucketPolicy, RateDecision } from '../rate-limit/token-bucket'
import { Problem } from './problem'

export interface RateLimits {
  api: BucketPolicy
  auth: BucketPolicy
  stream: BucketPolicy
  user: BucketPolicy
}

export interface HttpSettings {
  rateLimit: RateLimits
  trustProxy: boolean
  corsOrigins: string[]
  docs: boolean
}

export interface RequestMeta {
  id: string
  ip: string
  startedAt: number
}

export const requestMeta = new WeakMap<Request, RequestMeta>()

const REQUEST_ID = /^[\w.-]{8,128}$/
const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-site',
  'strict-transport-security': 'max-age=63072000; includeSubDomains',
}
const EXPOSED =
  'x-request-id, ratelimit-limit, ratelimit-remaining, ratelimit-reset, retry-after, etag, ' +
  'content-range, accept-ranges, content-length, www-authenticate'

export function rateHeaders(decision: RateDecision): Record<string, string> {
  return {
    'ratelimit-limit': String(decision.limit),
    'ratelimit-remaining': String(decision.remaining),
    'ratelimit-reset': String(decision.resetSec),
  }
}

export function tooManyRequests(decision: RateDecision): Problem {
  return new Problem(429, 'rate_limited', 'Too many requests', decision.retryAfterSec)
}

function policyFor(path: string, limits: RateLimits): [string, BucketPolicy] | null {
  if (/^\/v1\/auth\/(login|register)\/?$/.test(path)) return ['auth', limits.auth]
  if (path.startsWith('/v1/stream/')) return ['stream', limits.stream]
  if (path.startsWith('/v1/')) return ['api', limits.api]
  return null
}

export function edge({ limiter, logger }: Pick<Components, 'limiter' | 'logger'>, settings: HttpSettings) {
  const cors = new Set(settings.corsOrigins)

  return new Elysia({ name: 'edge' })
    .onRequest(({ request, server, set }) => {
      const incoming = request.headers.get('x-request-id')
      const ip =
        (settings.trustProxy && request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim()) ||
        server?.requestIP(request)?.address ||
        'unknown'
      const meta = {
        id: incoming && REQUEST_ID.test(incoming) ? incoming : Bun.randomUUIDv7(),
        ip,
        startedAt: performance.now(),
      }
      requestMeta.set(request, meta)
      Object.assign(set.headers, SECURITY_HEADERS, { 'x-request-id': meta.id })

      const origin = request.headers.get('origin')
      if (origin && cors.has(origin)) {
        Object.assign(set.headers, {
          'access-control-allow-origin': origin,
          'access-control-expose-headers': EXPOSED,
          vary: 'Origin',
        })
        if (request.method === 'OPTIONS') {
          return new Response(null, {
            status: 204,
            headers: {
              ...(set.headers as Record<string, string>),
              'access-control-allow-methods': 'GET, POST, OPTIONS',
              'access-control-allow-headers': 'authorization, content-type, range, x-request-id',
              'access-control-max-age': '600',
            },
          })
        }
      }

      const policy = policyFor(new URL(request.url).pathname, settings.rateLimit)
      if (!policy) return
      const decision = limiter.take(`${policy[0]}:${ip}`, policy[1])
      Object.assign(set.headers, rateHeaders(decision))
      if (!decision.allowed) throw tooManyRequests(decision)
    })
    .onAfterResponse({ as: 'global' }, ({ request, set, responseValue }) => {
      const meta = requestMeta.get(request) as RequestMeta
      const status = responseValue instanceof Response ? responseValue.status : Number(set.status ?? 200)
      logger({
        level: status >= 500 ? 'error' : 'info',
        msg: 'request',
        id: meta.id,
        ip: meta.ip,
        method: request.method,
        path: new URL(request.url).pathname,
        status,
        ms: Math.round((performance.now() - meta.startedAt) * 10) / 10,
      })
    })
}
