import type { CatalogKind, Home, Page, Player, SearchResult, Title } from './content'
import type { Either } from './either'
import type { Failure } from './failure'
import type { PlayerPrefs } from './player-prefs'
import type { Tracking } from './tracking'
import type { Credentials, User } from './user'

export type Outcome<V> = Promise<Either<V, Failure>>

export interface ContentGateway {
  home(): Outcome<Home>
  search(query: string): Outcome<SearchResult>
  catalogPage(kind: CatalogKind, page: number): Outcome<Page>
  categoryPage(slug: string, page: number): Outcome<Page>
  title(id: string): Outcome<Title>
  player(id: string): Outcome<Player>
}

export interface AuthGateway {
  register(credentials: Credentials): Outcome<User>
  login(credentials: Credentials): Outcome<User>
  refresh(): Outcome<User>
  logout(): Outcome<null>
  me(): Outcome<User>
  expiresAt(): number | null
  drop(): void
}

export interface SignOutSignal {
  announce(): void
  listen(listener: () => void): () => void
}

export interface StoredValues {
  tracking: Tracking
  primaryColor: string
  signedInHint: boolean
  meshPaused: boolean
  shortcutsEnabled: boolean
  playerName: string
  recentSearches: string[]
  playerPrefs: PlayerPrefs
  seriesMap: Record<string, string>
}

export interface StorageGateway {
  read<K extends keyof StoredValues>(key: K): StoredValues[K] | null
  write<K extends keyof StoredValues>(key: K, value: StoredValues[K]): void
  remove(key: keyof StoredValues): void
}

export interface Clock {
  now(): number
}
