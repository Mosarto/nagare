import { afterAll, describe, expect, test } from 'bun:test'
import { startApi } from '../support/harness'
import { stubProvider } from '../support/stub-provider'

const api = startApi({
  env: {
    CORS_ORIGINS: 'https://app.example.com',
    TRUST_PROXY: 'true',
    RATE_LIMIT_API: '2/60',
    RATE_LIMIT_USER: '3/60',
  },
})
afterAll(() => api.stop())

describe('edge', () => {
  test('security headers and a request id on every response', async () => {
    const res = await api.call('/health/live')
    expect(await res.json()).toEqual({ status: 'ok' })
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
    expect(res.headers.get('x-frame-options')).toBe('DENY')
    expect(res.headers.get('referrer-policy')).toBe('no-referrer')
    expect(res.headers.get('strict-transport-security')).toBe('max-age=63072000; includeSubDomains')
    expect(res.headers.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/)
  })

  test('the request id of the client is reused when it is valid', async () => {
    const ok = await api.call('/health/live', { headers: { 'x-request-id': 'req-12345678' } })
    expect(ok.headers.get('x-request-id')).toBe('req-12345678')
    const bad = await api.call('/health/live', { headers: { 'x-request-id': 'x' } })
    expect(bad.headers.get('x-request-id')).not.toBe('x')
  })

  test('CORS: an allowed origin gets the headers and the preflight', async () => {
    const preflight = await api.call('/v1/home', {
      method: 'OPTIONS',
      headers: { origin: 'https://app.example.com', 'access-control-request-method': 'GET' },
    })
    expect(preflight.status).toBe(204)
    expect(preflight.headers.get('access-control-allow-origin')).toBe('https://app.example.com')
    expect(preflight.headers.get('access-control-allow-headers')).toContain('authorization')
    const simple = await api.call('/health/live', { headers: { origin: 'https://app.example.com' } })
    expect(simple.headers.get('access-control-expose-headers')).toContain('ratelimit-remaining')
  })

  test('CORS: an unknown origin gets nothing', async () => {
    const res = await api.call('/health/live', { headers: { origin: 'https://malicioso.com' } })
    expect(res.headers.get('access-control-allow-origin')).toBeNull()
  })

  test('unknown route → 404 problem+json', async () => {
    const res = await api.call('/nada')
    expect(res.status).toBe(404)
    expect(await res.json()).toMatchObject({ status: 404, instance: '/nada', requestId: expect.any(String) })
  })

  test('rate limit per IP (X-Forwarded-For with TRUST_PROXY) with the standard headers', async () => {
    let forged = 0
    const as = (ip: string) =>
      api.call('/v1/home', { headers: { 'x-forwarded-for': `6.6.6.${++forged}, ${ip}` } })
    const statuses = [(await as('1.1.1.1')).status, (await as('1.1.1.1')).status]
    const third = await as('1.1.1.1')
    expect(statuses).toEqual([200, 200])
    expect(third.status).toBe(429)
    expect(third.headers.get('ratelimit-limit')).toBe('2')
    expect(third.headers.get('retry-after')).toBe('30')
    expect((await as('2.2.2.2')).status).toBe(200)
  })

  test('the rate limit per user holds even when the IP changes', async () => {
    const session = await api.signup()
    const statuses: number[] = []
    for (const ip of ['3.0.0.1', '3.0.0.2', '3.0.0.3', '3.0.0.4']) {
      const res = await api.call('/v1/auth/me', {
        token: session.accessToken,
        headers: { 'x-forwarded-for': ip },
      })
      statuses.push(res.status)
    }
    expect(statuses).toEqual([200, 200, 200, 429])
  })

  test('readiness shows the database, the providers and the cache; it fails when the database is down', async () => {
    const ready = await api.call('/health/ready')
    expect(await ready.json()).toMatchObject({
      status: 'ready',
      database: 'ok',
      providers: { demo: { state: 'closed' } },
    })
    const other = startApi()
    other.components.db.close()
    const down = await other.call('/health/ready')
    expect(down.status).toBe(503)
    expect((await down.json()).status).toBe('not_ready')
    await other.stop().catch(() => {})
  })

  test('OpenAPI documentation with bearer security', async () => {
    const spec = await (await api.call('/docs/json')).json()
    expect(spec.info.title).toBe('Nagare API')
    expect(spec.components.securitySchemes.bearer.scheme).toBe('bearer')
    expect(Object.keys(spec.paths)).toEqual(
      expect.arrayContaining(['/v1/home', '/v1/players/{id}', '/v1/stream/{id}']),
    )
    expect((await api.call('/docs')).status).toBe(200)
  })

  test('structured access log, without the query (where the stream token goes)', async () => {
    await api.call('/health/live?t=sentinel')
    const entry = api.logs.findLast((l) => l.msg === 'request' && l.path === '/health/live')
    expect(entry).toMatchObject({
      level: 'info',
      method: 'GET',
      status: 200,
      ms: expect.any(Number),
      ip: expect.any(String),
    })
    expect(JSON.stringify(api.logs)).not.toContain('sentinel')
  })

  test('unexpected error → generic 500 for the client, the detail only in the log', async () => {
    const broken = startApi({
      providers: {
        demo: stubProvider({
          home: () => {
            throw new Error('internal detail')
          },
        }),
      },
    })
    const session = await broken.signup()
    const res = await broken.call('/v1/home', { token: session.accessToken })
    await broken.stop()
    expect(res.status).toBe(500)
    expect(await res.text()).not.toContain('internal detail')
    expect(
      broken.logs.some((l) => l.msg === 'unhandled error' && String(l.error).includes('internal detail')),
    ).toBe(true)
  })
})
