import { type Credentials, CredentialsProblem } from '../models/user'

export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 128

export function normalizeCredentials({ email, password }: Credentials): Credentials {
  return { email: email.trim().toLowerCase(), password }
}

export function credentialsProblems({ email, password }: Credentials): CredentialsProblem[] {
  const problems: CredentialsProblem[] = []
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) problems.push(CredentialsProblem.Email)
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX)
    problems.push(CredentialsProblem.PasswordLength)
  return problems
}
