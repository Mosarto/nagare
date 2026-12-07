export interface User {
  id: string
  email: string
  createdAt: number
}

export interface Credentials {
  email: string
  password: string
}

export const CredentialsProblem = {
  Email: 'email',
  PasswordLength: 'password-length',
} as const
export type CredentialsProblem = (typeof CredentialsProblem)[keyof typeof CredentialsProblem]
