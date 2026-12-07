import { refreshTokenToRow, rowToRefreshToken } from '../adapters/user'
import type { RefreshTokenRow } from '../contract/db/schema'
import type { RefreshToken } from '../models/user'
import type { Db } from './client'

export function insertRefreshToken(db: Db, token: RefreshToken): void {
  db.query(
    'INSERT INTO refresh_tokens (hash, user_id, family_id, expires_at, revoked) VALUES ($hash, $user_id, $family_id, $expires_at, $revoked)',
  ).run({ ...refreshTokenToRow(token) })
}

export function selectRefreshToken(db: Db, hash: string): RefreshToken | null {
  const row = db
    .query<RefreshTokenRow, { hash: string }>('SELECT * FROM refresh_tokens WHERE hash = $hash')
    .get({ hash })
  return row && rowToRefreshToken(row)
}

export function revokeRefreshToken(db: Db, hash: string): boolean {
  return (
    db.query('UPDATE refresh_tokens SET revoked = 1 WHERE hash = $hash AND revoked = 0').run({ hash })
      .changes === 1
  )
}

export function revokeRefreshTokenFamily(db: Db, familyId: string): void {
  db.query('UPDATE refresh_tokens SET revoked = 1 WHERE family_id = $familyId').run({ familyId })
}

export function deleteExpiredRefreshTokens(db: Db, now: number): number {
  return db.query('DELETE FROM refresh_tokens WHERE expires_at <= $now').run({ now }).changes
}
