import { contractToSession } from '../../adapters/user'
import type { SessionContract } from '../../contract/in/auth'
import { type Either, err, ok } from '../../models/either'
import type { Failure } from '../../models/failure'
import type { User } from '../../models/user'
import type { HttpClient } from './client'

export interface LockManagerLike {
  request<T>(name: string, callback: () => Promise<T>): Promise<T>
}

export interface Granted {
  user: User
  accessToken: string
  expiresInSec: number
}

export type Refresher = () => Promise<Either<Granted, Failure>>

const LOCK_NAME = 'nagare-auth-refresh'
export const REFRESH_TIMEOUT_MS = 15_000

export function createRefresher(
  http: HttpClient,
  locks: LockManagerLike | null,
  timeoutMs = REFRESH_TIMEOUT_MS,
): Refresher {
  let inFlight: Promise<Either<Granted, Failure>> | null = null

  const call = async (): Promise<Either<Granted, Failure>> => {
    const result = await http.post<SessionContract>('/v1/auth/refresh', {
      signal: AbortSignal.timeout(timeoutMs),
    })
    return result.ok ? ok(contractToSession(result.value)) : err(result.error)
  }

  return () => {
    if (!inFlight) {
      const run = locks ? locks.request(LOCK_NAME, call) : call()
      inFlight = run.finally(() => {
        inFlight = null
      })
    }
    return inFlight
  }
}
