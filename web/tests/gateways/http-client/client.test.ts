import { describe, expect, test } from 'bun:test'
import { createHttpClient } from '../../../src/gateways/http-client/client'
import { FailureKind } from '../../../src/models/failure'
import { fakeFetch, json, problem } from '../../support/fake-fetch'

const client = (fake: ReturnType<typeof fakeFetch>) => createHttpClient({ fetch: fake.send, now: () => 0 })

describe('http client', () => {
  test('a successful body is returned and the request is relative, with no cache tricks', async () => {
    const fake = fakeFetch([json({ hello: 'world' })])
    const result = await client(fake).get<{ hello: string }>('/v1/home')
    expect(result).toEqual({ ok: true, value: { hello: 'world' } })
    expect(fake.calls[0]?.url).toBe('/v1/home')
    expect(fake.calls[0]?.headers.authorization).toBeUndefined()
    expect(fake.calls[0]?.url).not.toContain('?_')
  })

  test('the access token goes in the authorization header and a body is sent as JSON', async () => {
    const fake = fakeFetch([json({})])
    await client(fake).post('/v1/auth/login', { body: { email: 'a' }, accessToken: 'tok' })
    expect(fake.calls[0]).toMatchObject({
      method: 'POST',
      body: '{"email":"a"}',
      headers: { authorization: 'Bearer tok', 'content-type': 'application/json' },
    })
  })

  test('a problem+json answer becomes a typed failure with Retry-After', async () => {
    const fake = fakeFetch([problem(429, { detail: 'slow', retryAfter: '17', requestId: 'r1' })])
    const result = await client(fake).get('/v1/home')
    expect(result).toEqual({
      ok: false,
      error: {
        kind: FailureKind.RateLimited,
        status: 429,
        detail: 'slow',
        retryAfterSec: 17,
        requestId: 'r1',
      },
    })
  })

  test('404 and 503 map to their kinds', async () => {
    const fake = fakeFetch([problem(404), problem(503, { retryAfter: '5' })])
    expect(await client(fake).get('/a')).toMatchObject({ ok: false, error: { kind: FailureKind.NotFound } })
    expect(await client(fake).get('/b')).toMatchObject({
      ok: false,
      error: { kind: FailureKind.Unavailable, retryAfterSec: 5 },
    })
  })

  test('an error that is not JSON still becomes a failure from the status', async () => {
    const fake = fakeFetch([
      new Response('<html>bad gateway</html>', { status: 502, headers: { 'content-type': 'text/html' } }),
    ])
    expect(await client(fake).get('/x')).toMatchObject({
      ok: false,
      error: { kind: FailureKind.Unavailable, status: 502 },
    })
  })

  test('a broken problem body does not throw', async () => {
    const fake = fakeFetch([
      new Response('{nope', { status: 500, headers: { 'content-type': 'application/problem+json' } }),
    ])
    expect(await client(fake).get('/x')).toMatchObject({
      ok: false,
      error: { kind: FailureKind.Unknown, status: 500 },
    })
  })

  test('a network error is an offline failure', async () => {
    const fake = fakeFetch([new TypeError('Failed to fetch')])
    expect(await client(fake).get('/x')).toMatchObject({ ok: false, error: { kind: FailureKind.Offline } })
  })

  test('204 has no body and an unreadable success body is unknown', async () => {
    const fake = fakeFetch([new Response(null, { status: 204 }), new Response('not json', { status: 200 })])
    expect(await client(fake).post('/v1/auth/logout')).toEqual({ ok: true, value: null })
    expect(await client(fake).get('/x')).toMatchObject({ ok: false, error: { kind: FailureKind.Unknown } })
  })
})
