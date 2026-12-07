import { type Cookie, Elysia } from 'elysia'
import { sessionToContract, userToContract } from '../../adapters/user'
import type { Components } from '../../components'
import { credentialsBody, REFRESH_COOKIE } from '../../contract/in/auth'
import { endSession, getUser, loginUser, registerUser, rotateSession } from '../../controllers/auth'
import { AuthFailure, type Session } from '../../models/user'
import { authGuard } from './auth-guard'
import type { HttpSettings } from './edge'
import { Problem, valueOrThrow } from './problem'

const AUTH_PROBLEMS: Record<AuthFailure, readonly [status: number, code: string, detail: string]> = {
  [AuthFailure.InvalidEmail]: [400, 'validation', 'invalid email'],
  [AuthFailure.InvalidPassword]: [400, 'validation', 'password must have 8 to 128 characters'],
  [AuthFailure.EmailTaken]: [409, 'conflict', 'email already registered'],
  [AuthFailure.InvalidCredentials]: [401, 'unauthorized', 'invalid email or password'],
  [AuthFailure.InvalidRefreshToken]: [401, 'unauthorized', 'invalid refresh token'],
  [AuthFailure.RefreshTokenReused]: [401, 'unauthorized', 'refresh token reused'],
  [AuthFailure.RefreshTokenExpired]: [401, 'unauthorized', 'refresh token expired'],
  [AuthFailure.UserGone]: [401, 'unauthorized', 'user no longer exists'],
}
const authProblem = (failure: AuthFailure) => new Problem(...AUTH_PROBLEMS[failure])
const noStore = { 'cache-control': 'no-store' }
const AUTH_PATH = '/v1/auth'

const COOKIE = { httpOnly: true, secure: true, sameSite: 'strict', path: AUTH_PATH } as const
const SAME_ORIGIN = ['same-origin', 'none']

type CookieJar = Record<string, Cookie<unknown>>
const refreshOf = (cookie: CookieJar) => cookie[REFRESH_COOKIE] as Cookie<unknown>

function refuseOtherSites(request: Request): void {
  const site = request.headers.get('sec-fetch-site')
  if (site && !SAME_ORIGIN.includes(site)) throw new Problem(403, 'forbidden', 'cross-site request')
}

export function authRoutes(components: Components, settings: HttpSettings) {
  const keep = (cookie: CookieJar, session: Session) => {
    refreshOf(cookie).set({ ...COOKIE, value: session.refreshToken, maxAge: components.refreshTtlMs / 1000 })
    return sessionToContract(session)
  }
  const take = (cookie: CookieJar) => {
    const token = refreshOf(cookie).value
    refreshOf(cookie).set({ ...COOKIE, value: '', maxAge: 0 })
    return token
  }

  return new Elysia({ name: 'auth-routes', prefix: AUTH_PATH })
    .use(authGuard(components, settings.rateLimit.user))
    .post(
      '/register',
      async ({ body, set, cookie }) => {
        Object.assign(set.headers, noStore)
        const session = valueOrThrow(await registerUser(body, components), authProblem)
        set.status = 201
        return keep(cookie, session)
      },
      {
        body: credentialsBody(),
        detail: { tags: ['Auth'], summary: 'Create an account and start a session' },
      },
    )
    .post(
      '/login',
      async ({ body, set, cookie }) => {
        Object.assign(set.headers, noStore)
        return keep(cookie, valueOrThrow(await loginUser(body, components), authProblem))
      },
      {
        body: credentialsBody(),
        detail: { tags: ['Auth'], summary: 'Log in: access token (15 min) and the refresh cookie' },
      },
    )
    .post(
      '/refresh',
      async ({ set, cookie, request }) => {
        Object.assign(set.headers, noStore)
        refuseOtherSites(request)
        return keep(cookie, valueOrThrow(await rotateSession(take(cookie), components), authProblem))
      },
      {
        detail: {
          tags: ['Auth'],
          summary: 'Exchange the refresh cookie for a new access token',
          description:
            'The refresh token travels only in an httpOnly cookie. Rotation: the token used stops working. ' +
            'Reusing an old token ends the whole session.',
        },
      },
    )
    .post(
      '/logout',
      ({ set, cookie, request }) => {
        refuseOtherSites(request)
        endSession(take(cookie), components)
        set.status = 204
      },
      {
        detail: { tags: ['Auth'], summary: 'End the session (revokes the refresh token family)' },
      },
    )
    .get(
      '/me',
      ({ userId, set }) => {
        Object.assign(set.headers, noStore)
        return userToContract(valueOrThrow(getUser(userId, components), authProblem))
      },
      {
        auth: true,
        detail: { tags: ['Auth'], summary: 'The signed-in user', security: [{ bearer: [] }] },
      },
    )
}
