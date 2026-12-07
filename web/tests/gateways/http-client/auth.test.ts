import { describe, expect, test } from 'bun:test'
import { createAuthGateway } from '../../../src/gateways/http-client/auth'
import { createHttpClient } from '../../../src/gateways/http-client/client'
import { createRefresher, type LockManagerLike } from '../../../src/gateways/http-client/refresh'
import { FailureKind } from '../../../src/models/failure'
import { fakeFetch, json, problem, type Recorded } from '../../support/fake-fetch'

const session = (token: string) =>
  json({ user: { id: 'u1', email: 'a@b.co', createdAt: 1 }, accessToken: token, expiresIn: 900 })
const me = () => json({ id: 'u1', email: 'a@b.co', createdAt: 1 })

function queueLocks() {
  let tail: Promise<unknown> = Promise.resolve()
  const state = { active: 0, maxActive: 0, requests: 0 }
  const locks: LockManagerLike = {
    request(_name, callback) {
      state.requests++
      const run = tail.then(async () => {
        state.active++
        state.maxActive = Math.max(state.maxActive, state.active)
        try {
          return await callback()
        } finally {
          state.active--
        }
      })
      tail = run.catch(() => undefined)
      return run as never
    },
  }
  return { locks, state }
}

const delayed =
  (response: () => Response, ms = 5) =>
  async () => {
    await new Promise((resolve) => setTimeout(resolve, ms))
    return response()
  }

function build(
  handler: (request: Recorded) => Response | Promise<Response>,
  locks: LockManagerLike | null = null,
  now: () => number = () => 0,
) {
  const fake = fakeFetch(() => handler)
  const http = createHttpClient({ fetch: fake.send, now: () => 0 })
  return { fake, auth: createAuthGateway({ http, now, refresher: createRefresher(http, locks) }) }
}

describe('auth gateway', () => {
  test('login sends the credentials and keeps the token in memory only', async () => {
    const { fake, auth } = build((request) => (request.url.endsWith('/login') ? session('t1') : me()))
    const result = await auth.login({ email: 'a@b.co', password: 'secret123' })
    expect(result).toMatchObject({ ok: true, value: { email: 'a@b.co' } })
    expect(fake.calls[0]?.body).toBe('{"email":"a@b.co","password":"secret123"}')
    await auth.me()
    expect(fake.calls[1]?.headers.authorization).toBe('Bearer t1')
  })

  test('refresh sends no body and a 401 means anonymous', async () => {
    const { fake, auth } = build(() => problem(401))
    expect(await auth.refresh()).toMatchObject({ ok: false, error: { kind: FailureKind.Unauthorized } })
    expect(fake.calls[0]).toMatchObject({ url: '/v1/auth/refresh', method: 'POST', body: undefined })
  })

  test('me without a token refreshes first, then reads the user', async () => {
    const { fake, auth } = build((request) => (request.url.endsWith('/refresh') ? session('t2') : me()))
    expect(await auth.me()).toMatchObject({ ok: true, value: { id: 'u1' } })
    expect(fake.calls.map((call) => call.url)).toEqual(['/v1/auth/refresh', '/v1/auth/me'])
    expect(fake.calls[1]?.headers.authorization).toBe('Bearer t2')
  })

  test('me refreshes once when the token expired and gives up when that fails', async () => {
    let meCalls = 0
    const { fake, auth } = build((request) => {
      if (request.url.endsWith('/login')) return session('old')
      if (request.url.endsWith('/refresh')) return session('new')
      meCalls++
      return meCalls === 1 ? problem(401) : me()
    })
    await auth.login({ email: 'a@b.co', password: 'secret123' })
    expect(await auth.me()).toMatchObject({ ok: true })
    expect(fake.calls.map((call) => call.url)).toEqual([
      '/v1/auth/login',
      '/v1/auth/me',
      '/v1/auth/refresh',
      '/v1/auth/me',
    ])

    const failing = build((request) => (request.url.endsWith('/me') ? problem(401) : problem(401)))
    expect(await failing.auth.me()).toMatchObject({ ok: false, error: { kind: FailureKind.Unauthorized } })
  })

  test('me does not refresh for a failure that is not 401', async () => {
    const { fake, auth } = build((request) => (request.url.endsWith('/login') ? session('t') : problem(503)))
    await auth.login({ email: 'a@b.co', password: 'secret123' })
    expect(await auth.me()).toMatchObject({ ok: false, error: { kind: FailureKind.Unavailable } })
    expect(fake.calls).toHaveLength(2)
  })

  test('a failed login drops any token and a logout clears it', async () => {
    const { fake, auth } = build((request) => {
      if (request.url.endsWith('/register')) return session('t')
      if (request.url.endsWith('/login')) return problem(401)
      if (request.url.endsWith('/logout')) return new Response(null, { status: 204 })
      return problem(401)
    })
    await auth.register({ email: 'a@b.co', password: 'secret123' })
    expect(await auth.login({ email: 'a@b.co', password: 'bad' })).toMatchObject({ ok: false })
    expect(await auth.logout()).toEqual({ ok: true, value: null })
    await auth.me()
    expect(fake.calls.at(-1)?.url).toBe('/v1/auth/refresh')
  })

  test('a logout that fails still clears the token and reports the failure', async () => {
    const { auth } = build(() => problem(503))
    expect(await auth.logout()).toMatchObject({ ok: false, error: { kind: FailureKind.Unavailable } })
  })
})

describe('refresh serialization', () => {
  test('simultaneous refreshes in one tab share one request (React StrictMode double effect)', async () => {
    const { locks, state } = queueLocks()
    const { fake, auth } = build(
      delayed(() => session('t')),
      locks,
    )
    const [first, second] = await Promise.all([auth.refresh(), auth.refresh()])
    expect(fake.calls).toHaveLength(1)
    expect(state.requests).toBe(1)
    expect(first).toEqual(second)
  })

  test('a refresh after the first one finished makes a new request', async () => {
    const { fake, auth } = build(delayed(() => session('t')))
    await auth.refresh()
    await auth.refresh()
    expect(fake.calls).toHaveLength(2)
  })

  test('two tabs never refresh at the same time', async () => {
    const { locks, state } = queueLocks()
    let active = 0
    let maxActive = 0
    const handler = async () => {
      active++
      maxActive = Math.max(maxActive, active)
      await new Promise((resolve) => setTimeout(resolve, 5))
      active--
      return session('t')
    }
    const tabA = build(handler, locks)
    const tabB = build(handler, locks)
    await Promise.all([tabA.auth.refresh(), tabB.auth.refresh()])
    expect(state.requests).toBe(2)
    expect(maxActive).toBe(1)
  })

  test('without the Web Locks API the in-tab sharing still holds', async () => {
    const { fake, auth } = build(
      delayed(() => session('t')),
      null,
    )
    await Promise.all([auth.refresh(), auth.refresh(), auth.refresh()])
    expect(fake.calls).toHaveLength(1)
  })
})

describe('session expiry and safety', () => {
  test('the expiry follows expiresIn from the last grant and is cleared on logout', async () => {
    let clock = 10_000
    const { auth } = build(
      (request) => (request.url.endsWith('/logout') ? new Response(null, { status: 204 }) : session('t')),
      null,
      () => clock,
    )
    expect(auth.expiresAt()).toBeNull()
    await auth.login({ email: 'a@b.co', password: 'secret123' })
    expect(auth.expiresAt()).toBe(10_000 + 900_000)
    clock = 500_000
    await auth.refresh()
    expect(auth.expiresAt()).toBe(500_000 + 900_000)
    await auth.logout()
    expect(auth.expiresAt()).toBeNull()
  })

  test('a failed refresh for a reason other than 401 keeps the token and the expiry', async () => {
    let refreshes = 0
    const { auth } = build((request) => {
      if (request.url.endsWith('/login')) return session('t')
      refreshes++
      return problem(503)
    })
    await auth.login({ email: 'a@b.co', password: 'secret123' })
    expect(await auth.refresh()).toMatchObject({ ok: false, error: { kind: FailureKind.Unavailable } })
    expect(refreshes).toBe(1)
    expect(auth.expiresAt()).not.toBeNull()
  })

  test('a 401 on refresh forgets the expiry', async () => {
    const { auth } = build((request) => (request.url.endsWith('/login') ? session('t') : problem(401)))
    await auth.login({ email: 'a@b.co', password: 'secret123' })
    await auth.refresh()
    expect(auth.expiresAt()).toBeNull()
  })

  test('a refresh that finishes after logout does not bring the session back', async () => {
    const { auth } = build((request) =>
      request.url.endsWith('/logout')
        ? new Response(null, { status: 204 })
        : delayed(() => session('late'), 10)(),
    )
    const pending = auth.refresh()
    await auth.logout()
    expect(await pending).toMatchObject({ ok: false, error: { kind: FailureKind.Unauthorized } })
    expect(auth.expiresAt()).toBeNull()
  })

  test('with a rotating cookie the second tab refreshes after the first with the rotated value', async () => {
    const { locks } = queueLocks()
    const jar = { value: 'c0', seen: [] as string[] }
    const handler = async () => {
      const sent = jar.value
      jar.seen.push(sent)
      await new Promise((resolve) => setTimeout(resolve, 5))
      jar.value = `${sent}+`
      return session('t')
    }
    const tabA = build(handler, locks)
    const tabB = build(handler, locks)
    await Promise.all([tabA.auth.refresh(), tabB.auth.refresh()])
    expect(jar.seen).toEqual(['c0', 'c0+'])
  })

  test('without the lock the same two tabs would send the same cookie twice', async () => {
    const jar = { value: 'c0', seen: [] as string[] }
    const handler = async () => {
      const sent = jar.value
      jar.seen.push(sent)
      await new Promise((resolve) => setTimeout(resolve, 5))
      jar.value = `${sent}+`
      return session('t')
    }
    await Promise.all([build(handler).auth.refresh(), build(handler).auth.refresh()])
    expect(jar.seen).toEqual(['c0', 'c0'])
  })

  test('a refresh that never answers is aborted so the lock is released', async () => {
    const hangs = (_url: string, init: RequestInit = {}) =>
      new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new Error('aborted')))
      })
    const http = createHttpClient({ fetch: hangs, now: () => 0 })
    const { locks, state } = queueLocks()
    const refresh = createRefresher(http, locks, 20)
    const result = await refresh()
    expect(result).toMatchObject({ ok: false, error: { kind: FailureKind.Offline } })
    expect(state.active).toBe(0)
  })
})
