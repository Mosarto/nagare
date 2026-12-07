import type { Either } from './either'

export interface User {
  id: string
  email: string
  passwordHash: string
  createdAt: number
}

export interface Credentials {
  email: string
  password: string
}

export interface RefreshToken {
  hash: string
  userId: string
  familyId: string
  expiresAt: number
  revoked: boolean
}

export interface Session {
  user: User
  accessToken: string
  refreshToken: string
  expiresInSec: number
}

export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 128
export const EMAIL_MAX = 254

export const AuthFailure = {
  InvalidEmail: 'invalid-email',
  InvalidPassword: 'invalid-password',
  EmailTaken: 'email-taken',
  InvalidCredentials: 'invalid-credentials',
  InvalidRefreshToken: 'invalid-refresh-token',
  RefreshTokenReused: 'refresh-token-reused',
  RefreshTokenExpired: 'refresh-token-expired',
  UserGone: 'user-gone',
} as const
export type AuthFailure = (typeof AuthFailure)[keyof typeof AuthFailure]

export type AuthResult<T> = Either<AuthFailure, T>
