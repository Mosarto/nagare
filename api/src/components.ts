import type { Config } from './config'
import { type Db, openDatabase } from './db/client'
import { MemoryCache } from './gateways/cache/memory'
import { systemClock } from './gateways/clock/system'
import { createDemoProvider } from './gateways/http-client/demo'
import type { VideoClient } from './gateways/http-client/video'
import { createApp } from './gateways/http-server/app'
import { jsonLogger } from './gateways/logger/json'
import { createPasswordHasher, type PasswordHasher } from './gateways/password/argon2'
import { TokenBucketLimiter } from './gateways/rate-limit/token-bucket'
import { createTokenKey, type TokenKey } from './gateways/token/jwt'
import type { Cache } from './models/cache'
import type { Clock } from './models/clock'
import type { Logger } from './models/logger'
import { type ContentProviders, Provider } from './models/provider'

export interface Components {
  logger: Logger
  clock: Clock
  db: Db
  cache: Cache
  providers: ContentProviders
  providerOrder: readonly Provider[]
  video: VideoClient
  tokens: TokenKey
  refreshTtlMs: number
  hasher: PasswordHasher
  limiter: TokenBucketLimiter
}

export interface Overrides {
  clock?: Clock
  logger?: Logger
  fetch?: typeof fetch
  hasher?: PasswordHasher
  providers?: Partial<ContentProviders>
}

export interface System {
  app: ReturnType<typeof createApp>
  components: Components
  stop(): void
}

export function startSystem(config: Config, overrides: Overrides = {}): System {
  const clock = overrides.clock ?? systemClock
  const logger = overrides.logger ?? jsonLogger
  const fetchImpl = overrides.fetch ?? fetch
  const db = openDatabase(config.dbPath)

  const providers: ContentProviders = {
    [Provider.Demo]: createDemoProvider({ bouncer: { ...config.upstream, minIntervalMs: 0 } }, clock),
    ...overrides.providers,
  }

  const components: Components = {
    logger,
    clock,
    db,
    cache: new MemoryCache(config.cacheMaxEntries, clock, (key, failure) =>
      logger({ level: 'warn', msg: 'background refresh failed', key, failure }),
    ),
    providers,
    providerOrder: config.providers,
    video: {
      userAgent: config.upstream.userAgent,
      headersTimeoutMs: config.upstream.timeoutMs,
      allowedHosts: config.videoHosts,
      fetch: fetchImpl,
    },
    tokens: createTokenKey(config.jwt),
    refreshTtlMs: config.jwt.refreshTtlSec * 1000,
    hasher: overrides.hasher ?? createPasswordHasher(),
    limiter: new TokenBucketLimiter(clock),
  }
  return { app: createApp(components, config.http), components, stop: () => db.close() }
}
