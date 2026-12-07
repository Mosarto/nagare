import { rowToUser, userToRow } from '../adapters/user'
import type { UserRow } from '../contract/db/schema'
import type { User } from '../models/user'
import type { Db } from './client'

export function selectUserByEmail(db: Db, email: string): User | null {
  const row = db.query<UserRow, { email: string }>('SELECT * FROM users WHERE email = $email').get({ email })
  return row && rowToUser(row)
}

export function selectUserById(db: Db, id: string): User | null {
  const row = db.query<UserRow, { id: string }>('SELECT * FROM users WHERE id = $id').get({ id })
  return row && rowToUser(row)
}

export function insertUser(db: Db, user: User): boolean {
  try {
    db.query(
      'INSERT INTO users (id, email, password_hash, created_at) VALUES ($id, $email, $password_hash, $created_at)',
    ).run({ ...userToRow(user) })
    return true
  } catch (error) {
    if ((error as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') return false
    throw error
  }
}
