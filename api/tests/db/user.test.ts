import { expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, pingDatabase } from '../../src/db/client'
import {
  deleteExpiredRefreshTokens,
  insertRefreshToken,
  revokeRefreshToken,
  revokeRefreshTokenFamily,
  selectRefreshToken,
} from '../../src/db/refresh-token'
import { insertUser, selectUserByEmail, selectUserById } from '../../src/db/user'

const user = { id: 'u1', email: 'a@b.com', passwordHash: 'h', createdAt: 1 }
const token = { hash: 'h1', userId: 'u1', familyId: 'f1', expiresAt: 100, revoked: false }

test('users: inserts, selects, and a repeated email returns false instead of throwing', () => {
  const db = openDatabase(':memory:')
  expect(insertUser(db, user)).toBe(true)
  expect(selectUserByEmail(db, 'a@b.com')).toEqual(user)
  expect(selectUserById(db, 'u1')).toEqual(user)
  expect(selectUserById(db, 'nada')).toBeNull()
  expect(insertUser(db, { ...user, id: 'u2' })).toBe(false)
  db.close()
  expect(() => insertUser(db, { ...user, id: 'u3', email: 'c@d.com' })).toThrow()
})

test('refresh tokens: single revocation, family and purge', () => {
  const db = openDatabase(':memory:')
  insertUser(db, user)
  insertRefreshToken(db, token)
  insertRefreshToken(db, { ...token, hash: 'h2', expiresAt: 500 })
  expect(selectRefreshToken(db, 'h1')).toEqual(token)
  expect(revokeRefreshToken(db, 'h1')).toBe(true)
  expect(revokeRefreshToken(db, 'h1')).toBe(false)
  revokeRefreshTokenFamily(db, 'f1')
  expect(selectRefreshToken(db, 'h2')?.revoked).toBe(true)
  expect(deleteExpiredRefreshTokens(db, 200)).toBe(1)
  expect(selectRefreshToken(db, 'h1')).toBeNull()
  expect(selectRefreshToken(db, 'h2')).not.toBeNull()
})

test('creates the database folder on disk when it is missing; ping tells whether the database answers', () => {
  const dir = mkdtempSync(join(tmpdir(), 'nagare-'))
  const db = openDatabase(join(dir, 'sub', 'test.sqlite'))
  expect(db.query('PRAGMA journal_mode').get()).toEqual({ journal_mode: 'wal' })
  expect(pingDatabase(db)).toBe(true)
  db.close()
  expect(pingDatabase(db)).toBe(false)
  rmSync(dir, { recursive: true, force: true })
})
