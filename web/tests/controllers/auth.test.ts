import { describe, expect, test } from 'bun:test'
import {
  checkCredentials,
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
  renewSession,
  restoreSession,
  sessionNeedsRenewal,
  sessionRenewalDelay,
  watchRemoteSignOut,
} from '../../src/controllers/auth'
import { err } from '../../src/models/either'
import { FailureKind, failure } from '../../src/models/failure'
import { CredentialsProblem } from '../../src/models/user'
import { fakeAuth, fakeComponents, memoryStorage, USER } from '../support/fakes'

const GOOD = { email: ' Ana@Example.com ', password: 'secret123' }

describe('auth controllers', () => {
  test('login normalizes the email, calls the gateway and remembers the visitor signed in', async () => {
    const seen: string[] = []
    const auth = fakeAuth({
      login: async (credentials) => {
        seen.push(credentials.email)
        return { ok: true, value: USER }
      },
    })
    const storage = memoryStorage()
    const result = await loginUser(GOOD, fakeComponents({ auth, storage }))
    expect(result).toEqual({ ok: true, value: USER })
    expect(seen).toEqual(['ana@example.com'])
    expect(storage.read('signedInHint')).toBe(true)
  })

  test('invalid credentials never reach the gateway', async () => {
    const auth = fakeAuth()
    const result = await registerUser({ email: 'nope', password: 'short' }, fakeComponents({ auth }))
    expect(result).toMatchObject({ ok: false, error: { kind: FailureKind.Invalid } })
    expect(auth.calls).toEqual([])
  })

  test('a failed sign-up leaves the hint alone', async () => {
    const auth = fakeAuth({ register: async () => err(failure(FailureKind.Conflict, { status: 409 })) })
    const storage = memoryStorage()
    expect(await registerUser(GOOD, fakeComponents({ auth, storage }))).toMatchObject({ ok: false })
    expect(storage.read('signedInHint')).toBeNull()
  })

  test('without the hint no refresh is attempted and the visitor is anonymous', async () => {
    const auth = fakeAuth()
    expect(await restoreSession(fakeComponents({ auth }))).toEqual({ ok: true, value: null })
    expect(auth.calls).toEqual([])
  })

  test('with the hint the session is refreshed exactly once', async () => {
    const auth = fakeAuth()
    const result = await restoreSession(
      fakeComponents({ auth, storage: memoryStorage({ signedInHint: true }) }),
    )
    expect(result).toEqual({ ok: true, value: USER })
    expect(auth.calls).toEqual(['refresh'])
  })

  test('a 401 on restore means anonymous and clears the hint, not an error', async () => {
    const auth = fakeAuth({ refresh: async () => err(failure(FailureKind.Unauthorized, { status: 401 })) })
    const storage = memoryStorage({ signedInHint: true })
    expect(await restoreSession(fakeComponents({ auth, storage }))).toEqual({ ok: true, value: null })
    expect(storage.read('signedInHint')).toBeNull()
  })

  test('another failure on restore is reported and keeps the hint', async () => {
    const auth = fakeAuth({ refresh: async () => err(failure(FailureKind.Offline)) })
    const storage = memoryStorage({ signedInHint: true })
    expect(await restoreSession(fakeComponents({ auth, storage }))).toMatchObject({
      ok: false,
      error: { kind: FailureKind.Offline },
    })
    expect(storage.read('signedInHint')).toBe(true)
  })

  test('logout clears the hint even when the server call fails', async () => {
    const auth = fakeAuth({ logout: async () => err(failure(FailureKind.Offline)) })
    const storage = memoryStorage({ signedInHint: true })
    expect(await logoutUser(fakeComponents({ auth, storage }))).toMatchObject({ ok: false })
    expect(storage.read('signedInHint')).toBeNull()
  })

  test('the current user comes from the gateway and field problems are listed', async () => {
    expect(await getCurrentUser(fakeComponents())).toEqual({ ok: true, value: USER })
    expect(checkCredentials({ email: 'x', password: 'secret123' })).toEqual([CredentialsProblem.Email])
  })
})

describe('session renewal', () => {
  test('the renewal delay comes from the expiry the gateway reports and the clock', () => {
    const auth = fakeAuth({ expiresAt: () => 1_000_000 })
    const components = fakeComponents({ auth }, 100_000)
    expect(sessionRenewalDelay(components)).toBe(1_000_000 - 60_000 - 100_000)
    expect(sessionNeedsRenewal(components)).toBe(false)
    expect(sessionNeedsRenewal(fakeComponents({ auth }, 960_000))).toBe(true)
  })

  test('without a known expiry nothing is scheduled', () => {
    expect(sessionRenewalDelay(fakeComponents())).toBeNull()
  })

  test('renewing refreshes through the gateway even without the hint and returns the user', async () => {
    const auth = fakeAuth()
    expect(await renewSession(fakeComponents({ auth }))).toEqual({ ok: true, value: USER })
    expect(auth.calls).toEqual(['refresh'])
  })

  test('a 401 while renewing means anonymous and clears the hint', async () => {
    const auth = fakeAuth({ refresh: async () => err(failure(FailureKind.Unauthorized, { status: 401 })) })
    const storage = memoryStorage({ signedInHint: true })
    expect(await renewSession(fakeComponents({ auth, storage }))).toEqual({ ok: true, value: null })
    expect(storage.read('signedInHint')).toBeNull()
  })

  test('a network failure while renewing keeps the hint so it can be retried', async () => {
    const auth = fakeAuth({ refresh: async () => err(failure(FailureKind.Offline)) })
    const storage = memoryStorage({ signedInHint: true })
    expect(await renewSession(fakeComponents({ auth, storage }))).toMatchObject({ ok: false })
    expect(storage.read('signedInHint')).toBe(true)
  })

  test('logout announces to the other tabs', async () => {
    let announced = 0
    const signOut = { announce: () => void announced++, listen: () => () => undefined }
    await logoutUser(fakeComponents({ signOut }))
    expect(announced).toBe(1)
  })

  test('a sign-out from another tab drops the token and the hint without calling the server', () => {
    const storage = memoryStorage({ signedInHint: true })
    const auth = fakeAuth()
    let fire = () => {}
    const signOut = {
      announce: () => undefined,
      listen: (listener: () => void) => {
        fire = listener
        return () => undefined
      },
    }
    let notified = 0
    watchRemoteSignOut(() => void notified++, fakeComponents({ auth, storage, signOut }))
    fire()
    expect(auth.calls).toEqual(['drop'])
    expect(storage.read('signedInHint')).toBeNull()
    expect(notified).toBe(1)
  })
})
