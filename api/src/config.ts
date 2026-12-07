import type { BouncerOptions } from './gateways/http-client/bouncer'
import type { HttpSettings } from './gateways/http-server/edge'
import type { BucketPolicy } from './gateways/rate-limit/token-bucket'
import { Provider } from './models/provider'

export interface Config {
  host: string
  port: number
  providers: Provider[]
  upstream: BouncerOptions & { timeoutMs: number; userAgent: string }
  cacheMaxEntries: number
  jwt: { secret: string; issuer: string; accessTtlSec: number; refreshTtlSec: number; streamTtlSec: number }
  dbPath: string
  videoHosts: string[]
  http: HttpSettings
}

type Env = Record<string, string | undefined>

const DEFAULT_UA = 'nagare (+https://github.com/Mosarto/nagare)'
const KNOWN_PROVIDERS: readonly string[] = Object.values(Provider)

export function loadConfig(env: Env): Config {
  const read = new EnvReader(env)
  const config: Config = {
    host: read.string('HOST', '0.0.0.0'),
    port: read.int('PORT', 3000, 0, 65_535),
    providers: read.providers('PROVIDERS', Provider.Demo),
    upstream: {
      userAgent: read.string('UPSTREAM_USER_AGENT', DEFAULT_UA),
      timeoutMs: read.int('UPSTREAM_TIMEOUT_MS', 15_000, 100),
      maxConcurrent: read.int('UPSTREAM_MAX_CONCURRENT', 2, 1, 32),
      minIntervalMs: read.int('UPSTREAM_MIN_INTERVAL_MS', 400, 0),
      maxQueue: read.int('UPSTREAM_MAX_QUEUE', 50, 1),
      failureThreshold: read.int('UPSTREAM_FAILURE_THRESHOLD', 3, 1),
      cooldownMs: read.int('UPSTREAM_COOLDOWN_MS', 60_000, 1),
      maxCooldownMs: read.int('UPSTREAM_MAX_COOLDOWN_MS', 15 * 60_000, 1),
    },
    cacheMaxEntries: read.int('CACHE_MAX_ENTRIES', 5_000, 10),
    jwt: {
      secret: read.secret('JWT_SECRET'),
      issuer: read.string('JWT_ISSUER', 'nagare-api'),
      accessTtlSec: read.int('JWT_ACCESS_TTL_SEC', 15 * 60, 60),
      refreshTtlSec: read.int('JWT_REFRESH_TTL_SEC', 30 * 24 * 3600, 3600),
      streamTtlSec: read.int('JWT_STREAM_TTL_SEC', 6 * 3600, 60),
    },
    dbPath: read.string('DB_PATH', './data/nagare.sqlite'),
    videoHosts: read.list('VIDEO_HOSTS'),
    http: {
      rateLimit: {
        api: read.rate('RATE_LIMIT_API', '120/60'),
        auth: read.rate('RATE_LIMIT_AUTH', '10/60'),
        stream: read.rate('RATE_LIMIT_STREAM', '600/60'),
        user: read.rate('RATE_LIMIT_USER', '240/60'),
      },
      trustProxy: read.bool('TRUST_PROXY', false),
      corsOrigins: read.list('CORS_ORIGINS'),
      docs: read.bool('DOCS_ENABLED', true),
    },
  }
  read.throwIfInvalid()
  return config
}

class EnvReader {
  private readonly problems: string[] = []

  constructor(private readonly env: Env) {}

  string(name: string, fallback: string): string {
    return this.env[name]?.trim() || fallback
  }

  int(name: string, fallback: number, min = 0, max = Number.MAX_SAFE_INTEGER): number {
    const raw = this.env[name]
    if (raw === undefined || raw === '') return fallback
    const value = Number(raw)
    if (!Number.isInteger(value) || value < min || value > max) {
      this.problems.push(`${name} must be an integer between ${min} and ${max}`)
      return fallback
    }
    return value
  }

  bool(name: string, fallback: boolean): boolean {
    const raw = this.env[name]?.toLowerCase()
    if (!raw) return fallback
    if (raw === 'true' || raw === '1') return true
    if (raw === 'false' || raw === '0') return false
    this.problems.push(`${name} must be true or false`)
    return fallback
  }

  list(name: string, fallback = ''): string[] {
    return (this.env[name] ?? fallback).split(',').flatMap((item) => item.trim() || [])
  }

  providers(name: string, fallback: string): Provider[] {
    const names = [...new Set(this.list(name, fallback))]
    const unknown = names.filter((item) => !KNOWN_PROVIDERS.includes(item))
    if (names.length === 0 || unknown.length > 0)
      this.problems.push(`${name} must list at least one of: ${KNOWN_PROVIDERS.join(', ')}`)
    return names.filter((item): item is Provider => KNOWN_PROVIDERS.includes(item))
  }

  rate(name: string, fallback: string): BucketPolicy {
    const match = /^(\d+)\/(\d+)$/.exec(this.string(name, fallback))
    if (!match || Number(match[1]) < 1 || Number(match[2]) < 1) {
      this.problems.push(`${name} must look like 120/60 (requests/seconds)`)
      return { capacity: 1, windowMs: 1000 }
    }
    return { capacity: Number(match[1]), windowMs: Number(match[2]) * 1000 }
  }

  secret(name: string): string {
    const value = this.env[name] ?? ''
    if (value.length < 32) this.problems.push(`${name} is required and must have at least 32 characters`)
    return value
  }

  throwIfInvalid(): void {
    if (this.problems.length) throw new Error(`Invalid configuration:\n- ${this.problems.join('\n- ')}`)
  }
}
