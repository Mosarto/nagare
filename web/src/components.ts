import { createAuthGateway } from './gateways/http-client/auth'
import { createHttpClient } from './gateways/http-client/client'
import { createContentGateway } from './gateways/http-client/content'
import { createRefresher, type LockManagerLike } from './gateways/http-client/refresh'
import { createLocalStorageGateway } from './gateways/storage/local-storage'
import { createSignOutSignal } from './gateways/storage/sign-out-signal'
import type { AuthGateway, Clock, ContentGateway, SignOutSignal, StorageGateway } from './models/ports'

export interface Components {
  content: ContentGateway
  auth: AuthGateway
  storage: StorageGateway
  signOut: SignOutSignal
  clock: Clock
}

export function startComponents(): Components {
  const clock: Clock = { now: () => Date.now() }
  const http = createHttpClient({ fetch: (input, init) => fetch(input, init), now: clock.now })
  const locks: LockManagerLike | null = 'locks' in navigator ? navigator.locks : null
  return {
    content: createContentGateway(http),
    auth: createAuthGateway({ http, refresher: createRefresher(http, locks) }),
    storage: createLocalStorageGateway(localStorage),
    signOut: createSignOutSignal((name) =>
      'BroadcastChannel' in globalThis ? new BroadcastChannel(name) : null,
    ),
    clock,
  }
}
