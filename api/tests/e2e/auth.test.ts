import { afterAll, describe, expect, test } from 'bun:test'
import { refreshCookieOf, startApi } from '../support/harness'

const api = startApi()
afterAll(() => api.stop())

const post = (path: string, json: unknown) => api.call(path, { method: 'POST', json })
const withCookie = (path: string, cookie: string) => api.call(path, { method: 'POST', headers: { cookie } })

describe('sign-up and login', () => {
  test('sign-up returns a session and does not expose the password hash', async () => {
    const res = await post('/v1/auth/register', { email: 'Ana@Example.com', password: 'strong-pass-1' })
    expect(res.status).toBe(201)
    expect(res.headers.get('cache-control')).toBe('no-store')
    const body = await res.json()
    expect(body.user).toEqual({
      id: expect.any(String),
      email: 'ana@example.com',
      createdAt: expect.any(Number),
    })
    expect(body).toMatchObject({ accessToken: expect.any(String), expiresIn: 900 })
    expect(JSON.stringify(body)).not.toContain('passwordHash')
    expect(body.refreshToken).toBeUndefined()
    const cookie = res.headers.get('set-cookie') ?? ''
    expect(cookie).toMatch(/^refresh_token=[\w-]{20,}; /)
    for (const attribute of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/v1/auth', 'Max-Age=2592000'])
      expect(cookie).toContain(attribute)
  })

  test('repeated email → 409', async () => {
    await post('/v1/auth/register', { email: 'dup@x.com', password: 'strong-pass-1' })
    const res = await post('/v1/auth/register', { email: 'DUP@x.com', password: 'strong-pass-1' })
    expect(res.status).toBe(409)
    expect(res.headers.get('content-type')).toBe('application/problem+json')
  })

  test('body validation → 400 with the fields', async () => {
    const res = await post('/v1/auth/register', { email: 'not-an-email', password: '123' })
    expect(res.status).toBe(400)
    const problem = await res.json()
    expect(problem).toMatchObject({ status: 400, title: 'Bad Request', instance: '/v1/auth/register' })
    expect(problem.errors.length).toBeGreaterThan(0)
  })

  test('malformed JSON → 400', async () => {
    const res = await api.call('/v1/auth/login', {
      method: 'POST',
      body: '{"email":',
      headers: { 'content-type': 'application/json' },
    })
    expect(res.status).toBe(400)
  })

  test('login with the right password, a wrong password and an unknown email', async () => {
    await post('/v1/auth/register', { email: 'bia@x.com', password: 'strong-pass-1' })
    expect((await post('/v1/auth/login', { email: 'bia@x.com', password: 'strong-pass-1' })).status).toBe(200)
    const wrong = await post('/v1/auth/login', { email: 'bia@x.com', password: 'wrong-pass-1' })
    const ghost = await post('/v1/auth/login', { email: 'nobody@x.com', password: 'wrong-pass-1' })
    expect(wrong.status).toBe(401)
    expect(ghost.status).toBe(401)
    expect((await wrong.json()).detail).toBe((await ghost.json()).detail)
  })
})

describe('session', () => {
  test('/me with and without a token', async () => {
    const session = await api.signup()
    const me = await api.call('/v1/auth/me', { token: session.accessToken })
    expect(await me.json()).toEqual(session.user)
    expect(me.headers.get('cache-control')).toBe('no-store')
    const missing = await api.call('/v1/auth/me')
    expect(missing.status).toBe(401)
    expect(missing.headers.get('www-authenticate')).toBe('Bearer')
    const invalid = await api.call('/v1/auth/me', { token: 'invalid' })
    expect(invalid.status).toBe(401)
    expect(invalid.headers.get('www-authenticate')).toBe('Bearer error="invalid_token"')
  })

  test('refresh rotates; reusing the old one ends the whole session', async () => {
    const session = await api.signup()
    const first = await withCookie('/v1/auth/refresh', session.cookie)
    expect(first.status).toBe(200)
    const rotated = refreshCookieOf(first)
    expect(rotated).not.toBe(session.cookie)
    expect((await first.json()).accessToken).toEqual(expect.any(String))

    const reuse = await withCookie('/v1/auth/refresh', session.cookie)
    expect(reuse.status).toBe(401)
    expect((await reuse.json()).detail).toBe('refresh token reused')
    expect(reuse.headers.get('set-cookie')).toContain('Max-Age=0')
    expect((await withCookie('/v1/auth/refresh', rotated)).status).toBe(401)
  })

  test('unknown and expired refresh token', async () => {
    expect((await withCookie('/v1/auth/refresh', `refresh_token=${'x'.repeat(43)}`)).status).toBe(401)
    expect((await api.call('/v1/auth/refresh', { method: 'POST' })).status).toBe(401)
    for (const bad of ['abc', 'x'.repeat(300), '%E0%A4%A']) {
      const res = await withCookie('/v1/auth/refresh', `refresh_token=${bad}`)
      expect(res.status).toBe(401)
      expect(res.headers.get('set-cookie')).toContain('Max-Age=0')
    }
    const session = await api.signup()
    api.clock.advance(31 * 24 * 3600 * 1000)
    const res = await withCookie('/v1/auth/refresh', session.cookie)
    api.clock.advance(-31 * 24 * 3600 * 1000)
    expect((await res.json()).detail).toBe('refresh token expired')
  })

  test('logout revokes and is idempotent', async () => {
    const session = await api.signup()
    const out = await withCookie('/v1/auth/logout', session.cookie)
    expect(out.status).toBe(204)
    expect(out.headers.get('set-cookie')).toContain('Max-Age=0')
    expect((await withCookie('/v1/auth/logout', session.cookie)).status).toBe(204)
    expect((await withCookie('/v1/auth/logout', `refresh_token=${'y'.repeat(43)}`)).status).toBe(204)
    expect((await api.call('/v1/auth/logout', { method: 'POST' })).status).toBe(204)
    expect((await withCookie('/v1/auth/refresh', session.cookie)).status).toBe(401)
  })

  test('a broken cookie does not block login or sign-up', async () => {
    const res = await api.call('/v1/auth/register', {
      method: 'POST',
      json: { email: 'cookie@x.com', password: 'strong-pass-1' },
      headers: { cookie: 'refresh_token=a' },
    })
    expect(res.status).toBe(201)
  })

  test('refresh and logout refuse a request that another site started', async () => {
    const session = await api.signup()
    for (const site of ['cross-site', 'same-site']) {
      for (const path of ['/v1/auth/refresh', '/v1/auth/logout']) {
        const res = await api.call(path, {
          method: 'POST',
          headers: { cookie: session.cookie, 'sec-fetch-site': site },
        })
        expect(res.status).toBe(403)
      }
    }
    const own = await api.call('/v1/auth/refresh', {
      method: 'POST',
      headers: { cookie: session.cookie, 'sec-fetch-site': 'same-origin' },
    })
    expect(own.status).toBe(200)
  })

  test('deleted user: the token and the refresh token stop working', async () => {
    const session = await api.signup()
    api.components.db.query('DELETE FROM users WHERE id = $id').run({ id: session.user.id })
    expect((await api.call('/v1/auth/me', { token: session.accessToken })).status).toBe(401)
    expect((await withCookie('/v1/auth/refresh', session.cookie)).status).toBe(401)
  })
})

describe('body limits', () => {
  test('a body over 16 KB → 413 before any parsing', async () => {
    const res = await post('/v1/auth/login', { email: 'a@b.com', password: 'x'.repeat(20_000) })
    expect(res.status).toBe(413)
  })
})

describe('authentication rate limit', () => {
  test('brute force on login gets 429 with Retry-After', async () => {
    const strict = startApi({ env: { RATE_LIMIT_AUTH: '3/60' } })
    const statuses: number[] = []
    let last: Response | undefined
    for (let i = 0; i < 4; i++) {
      last = await strict.call('/v1/auth/login', {
        method: 'POST',
        json: { email: 'a@b.com', password: 'qualquer-1' },
      })
      statuses.push(last.status)
    }
    expect(statuses).toEqual([401, 401, 401, 429])
    expect(last?.headers.get('retry-after')).toBe('20')
    expect(last?.headers.get('ratelimit-remaining')).toBe('0')
    expect((await strict.call('/v1/auth/me')).status).toBe(401)
    await strict.stop()
  })
})
