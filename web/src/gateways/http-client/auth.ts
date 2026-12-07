import { contractToSession, contractToUser, credentialsToBody } from '../../adapters/user'
import type { SessionContract, UserContract } from '../../contract/in/auth'
import { type Either, err, ok } from '../../models/either'
import { type Failure, FailureKind, failure } from '../../models/failure'
import type { AuthGateway } from '../../models/ports'
import type { User } from '../../models/user'
import type { HttpClient } from './client'
import type { Granted, Refresher } from './refresh'

interface Deps {
  http: HttpClient
  refresher: Refresher
  now?: () => number
}

export function createAuthGateway({ http, refresher, now = Date.now }: Deps): AuthGateway {
  let accessToken: string | null = null
  let expiresAt: number | null = null
  let generation = 0

  const forget = () => {
    accessToken = null
    expiresAt = null
  }

  const keep = (result: Either<Granted, Failure>, dropOnAnyFailure: boolean): Either<User, Failure> => {
    if (!result.ok) {
      if (dropOnAnyFailure || result.error.kind === FailureKind.Unauthorized) forget()
      return err(result.error)
    }
    accessToken = result.value.accessToken
    expiresAt = now() + result.value.expiresInSec * 1000
    return ok(result.value.user)
  }

  const renew = async (): Promise<Either<User, Failure>> => {
    const started = generation
    const result = await refresher()
    if (started !== generation) return err(failure(FailureKind.Unauthorized))
    return keep(result, false)
  }

  const start = async (path: string, body: unknown): Promise<Either<User, Failure>> => {
    const result = await http.post<SessionContract>(path, { body })
    return keep(result.ok ? ok(contractToSession(result.value)) : err(result.error), true)
  }

  const fetchMe = async (): Promise<Either<User, Failure>> => {
    const result = await http.get<UserContract>('/v1/auth/me', { accessToken })
    return result.ok ? ok(contractToUser(result.value)) : err(result.error)
  }

  return {
    register: (credentials) => start('/v1/auth/register', credentialsToBody(credentials)),
    login: (credentials) => start('/v1/auth/login', credentialsToBody(credentials)),
    refresh: renew,
    expiresAt: () => expiresAt,
    drop() {
      generation++
      forget()
    },
    async logout() {
      generation++
      forget()
      const result = await http.post<null>('/v1/auth/logout')
      return result.ok ? ok(null) : err(result.error)
    },
    async me() {
      if (!accessToken) {
        const granted = await renew()
        if (!granted.ok) return granted
      }
      const first = await fetchMe()
      if (first.ok || first.error.kind !== FailureKind.Unauthorized) return first
      const renewed = await renew()
      return renewed.ok ? fetchMe() : renewed
    },
  }
}
