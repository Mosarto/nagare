import type { RefreshTokenRow, UserRow } from '../contract/db/schema'
import type { SessionContract, UserContract } from '../contract/out/auth'
import type { RefreshToken, Session, User } from '../models/user'

export function rowToUser(row: UserRow): User {
  return { id: row.id, email: row.email, passwordHash: row.password_hash, createdAt: row.created_at }
}

export function userToRow(user: User): UserRow {
  return { id: user.id, email: user.email, password_hash: user.passwordHash, created_at: user.createdAt }
}

export function rowToRefreshToken(row: RefreshTokenRow): RefreshToken {
  return {
    hash: row.hash,
    userId: row.user_id,
    familyId: row.family_id,
    expiresAt: row.expires_at,
    revoked: row.revoked === 1,
  }
}

export function refreshTokenToRow(token: RefreshToken): RefreshTokenRow {
  return {
    hash: token.hash,
    user_id: token.userId,
    family_id: token.familyId,
    expires_at: token.expiresAt,
    revoked: token.revoked ? 1 : 0,
  }
}

export function userToContract(user: User): UserContract {
  return { id: user.id, email: user.email, createdAt: user.createdAt }
}

export function sessionToContract(session: Session): SessionContract {
  return {
    user: userToContract(session.user),
    accessToken: session.accessToken,
    expiresIn: session.expiresInSec,
  }
}
