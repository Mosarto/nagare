import type { Components } from '../../src/components'
import { type Either, err, ok } from '../../src/models/either'
import { type Failure, FailureKind, failure } from '../../src/models/failure'
import type { AuthGateway, ContentGateway, StorageGateway, StoredValues } from '../../src/models/ports'
import type { User } from '../../src/models/user'

export const USER: User = { id: 'u1', email: 'ana@example.com', createdAt: 1 }

export function memoryStorage(
  initial: Partial<StoredValues> = {},
): StorageGateway & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>(Object.entries(initial))
  return {
    data,
    read: (key) => (data.has(key) ? (data.get(key) as never) : null),
    write: (key, value) => void data.set(key, value),
    remove: (key) => void data.delete(key),
  }
}

export const notFound = () => err(failure(FailureKind.NotFound, { status: 404 }))

export function fakeContent(overrides: Partial<ContentGateway> = {}): ContentGateway {
  const missing = async () => notFound()
  return {
    home: missing,
    search: missing,
    catalogPage: missing,
    categoryPage: missing,
    title: missing,
    player: missing,
    ...overrides,
  }
}

export function fakeAuth(overrides: Partial<AuthGateway> = {}): AuthGateway & { calls: string[] } {
  const calls: string[] = []
  const track = (name: string, result: () => Either<User, Failure>) => async () => {
    calls.push(name)
    return result()
  }
  return {
    calls,
    register: track('register', () => ok(USER)),
    login: track('login', () => ok(USER)),
    refresh: track('refresh', () => ok(USER)),
    logout: async () => {
      calls.push('logout')
      return ok(null)
    },
    me: track('me', () => ok(USER)),
    expiresAt: () => null,
    drop: () => void calls.push('drop'),
    ...overrides,
  }
}

export function fakeComponents(overrides: Partial<Components> = {}, now = 1000): Components {
  return {
    content: fakeContent(),
    auth: fakeAuth(),
    storage: memoryStorage(),
    clock: { now: () => now },
    signOut: { announce: () => undefined, listen: () => () => undefined },
    ...overrides,
  }
}
