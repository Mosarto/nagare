import type { Components } from '../components'
import { credentialsProblems, normalizeCredentials } from '../logic/credentials'
import { isRenewalDue, renewalDelayMs } from '../logic/session'
import { err, ok } from '../models/either'
import { FailureKind, failure } from '../models/failure'
import type { Outcome } from '../models/ports'
import type { Credentials, CredentialsProblem, User } from '../models/user'

type Needs = Pick<Components, 'auth' | 'storage'>

async function enter(
  credentials: Credentials,
  start: (credentials: Credentials) => Outcome<User>,
  components: Needs,
): Outcome<User> {
  const clean = normalizeCredentials(credentials)
  if (credentialsProblems(clean).length > 0) return err(failure(FailureKind.Invalid))
  const result = await start(clean)
  if (result.ok) components.storage.write('signedInHint', true)
  return result
}

export const registerUser = (credentials: Credentials, components: Needs): Outcome<User> =>
  enter(credentials, (clean) => components.auth.register(clean), components)

export const loginUser = (credentials: Credentials, components: Needs): Outcome<User> =>
  enter(credentials, (clean) => components.auth.login(clean), components)

export async function renewSession(components: Needs): Outcome<User | null> {
  const result = await components.auth.refresh()
  if (result.ok) return result
  if (result.error.kind === FailureKind.Unauthorized) {
    components.storage.remove('signedInHint')
    return ok(null)
  }
  return result
}

export async function restoreSession(components: Needs): Outcome<User | null> {
  if (!components.storage.read('signedInHint')) return ok(null)
  return renewSession(components)
}

export const sessionRenewalDelay = (components: Pick<Components, 'auth' | 'clock'>): number | null =>
  renewalDelayMs(components.auth.expiresAt(), components.clock.now())

export const sessionNeedsRenewal = (components: Pick<Components, 'auth' | 'clock'>): boolean =>
  isRenewalDue(components.auth.expiresAt(), components.clock.now())

export async function logoutUser(components: Needs & Pick<Components, 'signOut'>): Outcome<null> {
  const result = await components.auth.logout()
  components.storage.remove('signedInHint')
  components.signOut.announce()
  return result
}

export function watchRemoteSignOut(onSignedOut: () => void, components: Needs & Pick<Components, 'signOut'>) {
  return components.signOut.listen(() => {
    components.auth.drop()
    components.storage.remove('signedInHint')
    onSignedOut()
  })
}

export const getCurrentUser = (components: Needs): Outcome<User> => components.auth.me()

export const checkCredentials = (credentials: Credentials): CredentialsProblem[] =>
  credentialsProblems(normalizeCredentials(credentials))
