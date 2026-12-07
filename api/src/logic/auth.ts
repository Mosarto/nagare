import { EMAIL_MAX, PASSWORD_MAX, PASSWORD_MIN, type RefreshToken } from '../models/user'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function normalizeEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase()
  return email.length <= EMAIL_MAX && EMAIL.test(email) ? email : null
}

export function isAcceptablePassword(password: string): boolean {
  return password.length >= PASSWORD_MIN && password.length <= PASSWORD_MAX
}

export function isRefreshTokenShaped(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 20 && value.length <= 200
}

export function isExpired(token: RefreshToken, now: number): boolean {
  return token.expiresAt <= now
}
