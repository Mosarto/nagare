import type { Components } from '../components'
import {
  deleteExpiredRefreshTokens,
  insertRefreshToken,
  revokeRefreshToken,
  revokeRefreshTokenFamily,
  selectRefreshToken,
} from '../db/refresh-token'
import { insertUser, selectUserByEmail, selectUserById } from '../db/user'
import { hashPassword, verifyPassword } from '../gateways/password/argon2'
import { issueAccessToken } from '../gateways/token/jwt'
import { hashRefreshToken, newId, newRefreshToken } from '../gateways/token/random'
import { isAcceptablePassword, isExpired, isRefreshTokenShaped, normalizeEmail } from '../logic/auth'
import { err, ok } from '../models/either'
import { AuthFailure, type AuthResult, type Credentials, type Session, type User } from '../models/user'

type Sessions = Pick<Components, 'db' | 'tokens' | 'clock' | 'refreshTtlMs'>

export async function registerUser(
  credentials: Credentials,
  components: Components,
): Promise<AuthResult<Session>> {
  const { db, hasher, clock } = components
  const email = normalizeEmail(credentials.email)
  if (!email) return err(AuthFailure.InvalidEmail)
  if (!isAcceptablePassword(credentials.password)) return err(AuthFailure.InvalidPassword)
  if (selectUserByEmail(db, email)) return err(AuthFailure.EmailTaken)
  const user: User = {
    id: newId(),
    email,
    passwordHash: await hashPassword(credentials.password, hasher),
    createdAt: clock.now(),
  }
  if (!insertUser(db, user)) return err(AuthFailure.EmailTaken)
  return ok(await startSession(user, newId(), components))
}

export async function loginUser(
  credentials: Credentials,
  components: Components,
): Promise<AuthResult<Session>> {
  const { db, hasher } = components
  const email = normalizeEmail(credentials.email)
  const user = email ? selectUserByEmail(db, email) : null
  const matches = await verifyPassword(credentials.password, user?.passwordHash ?? null, hasher)
  if (!user || !matches) return err(AuthFailure.InvalidCredentials)
  return ok(await startSession(user, newId(), components))
}

export async function rotateSession(
  refreshToken: unknown,
  components: Sessions,
): Promise<AuthResult<Session>> {
  const { db, clock } = components
  if (!isRefreshTokenShaped(refreshToken)) return err(AuthFailure.InvalidRefreshToken)
  const stored = selectRefreshToken(db, hashRefreshToken(refreshToken))
  if (!stored) return err(AuthFailure.InvalidRefreshToken)
  if (stored.revoked || !revokeRefreshToken(db, stored.hash)) {
    revokeRefreshTokenFamily(db, stored.familyId)
    return err(AuthFailure.RefreshTokenReused)
  }
  if (isExpired(stored, clock.now())) return err(AuthFailure.RefreshTokenExpired)
  const user = selectUserById(db, stored.userId)
  if (!user) return err(AuthFailure.UserGone)
  return ok(await startSession(user, stored.familyId, components))
}

export function endSession(refreshToken: unknown, { db }: Pick<Components, 'db'>): void {
  if (!isRefreshTokenShaped(refreshToken)) return
  const stored = selectRefreshToken(db, hashRefreshToken(refreshToken))
  if (stored) revokeRefreshTokenFamily(db, stored.familyId)
}

export function getUser(userId: string, { db }: Pick<Components, 'db'>): AuthResult<User> {
  const user = selectUserById(db, userId)
  return user ? ok(user) : err(AuthFailure.UserGone)
}

export function purgeExpiredSessions({ db, clock }: Pick<Components, 'db' | 'clock'>): number {
  return deleteExpiredRefreshTokens(db, clock.now())
}

async function startSession(
  user: User,
  familyId: string,
  { db, tokens, clock, refreshTtlMs }: Sessions,
): Promise<Session> {
  const refresh = newRefreshToken()
  insertRefreshToken(db, {
    hash: refresh.hash,
    userId: user.id,
    familyId,
    expiresAt: clock.now() + refreshTtlMs,
    revoked: false,
  })
  const access = await issueAccessToken(user.id, tokens)
  return { user, accessToken: access.token, refreshToken: refresh.raw, expiresInSec: access.expiresInSec }
}
