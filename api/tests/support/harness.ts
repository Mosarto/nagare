import { startSystem } from '../../src/components'
import { loadConfig } from '../../src/config'
import { createDemoProvider } from '../../src/gateways/http-client/demo'
import type { DemoOrigin } from '../../src/gateways/http-client/demo-catalogue'
import { createPasswordHasher } from '../../src/gateways/password/argon2'
import type { ContentProvider, Provider } from '../../src/models/provider'

export const SECRET = 'test-secret-with-more-than-32-characters!'

export class TestClock {
  offset = 0
  now = () => Date.now() + this.offset
  advance(ms: number) {
    this.offset += ms
  }
}

export interface ApiOptions {
  env?: Record<string, string>
  origin?: DemoOrigin
  fetch?: typeof fetch
  providers?: Record<string, ContentProvider>
}

export function startApi(options: ApiOptions = {}) {
  const clock = new TestClock()
  const logs: Record<string, unknown>[] = []
  const config = loadConfig({
    PORT: '0',
    HOST: '127.0.0.1',
    JWT_SECRET: SECRET,
    DB_PATH: ':memory:',
    UPSTREAM_MIN_INTERVAL_MS: '0',
    UPSTREAM_MAX_CONCURRENT: '4',
    RATE_LIMIT_API: '1000/60',
    RATE_LIMIT_AUTH: '1000/60',
    RATE_LIMIT_STREAM: '1000/60',
    RATE_LIMIT_USER: '1000/60',
    ...options.env,
  })
  const system = startSystem(config, {
    clock,
    fetch: options.fetch,
    logger: (entry) => logs.push(entry),
    providers: {
      demo: createDemoProvider({ bouncer: { ...config.upstream, minIntervalMs: 0 } }, clock, options.origin),
      ...(options.providers as Partial<Record<Provider, ContentProvider>>),
    },
    hasher: createPasswordHasher({ memoryCost: 1024, timeCost: 1 }),
  })
  for (const name of Object.keys(options.providers ?? {}))
    if (!system.components.providerOrder.includes(name as Provider))
      (system.components.providerOrder as Provider[]).push(name as Provider)
  const app = system.app.listen({ hostname: '127.0.0.1', port: 0 })
  const base = `http://127.0.0.1:${app.server?.port}`

  const call = (path: string, init: RequestInit & { token?: string; json?: unknown } = {}) => {
    const headers = new Headers(init.headers)
    if (init.token) headers.set('authorization', `Bearer ${init.token}`)
    if (init.json !== undefined) headers.set('content-type', 'application/json')
    return fetch(base + path, {
      ...init,
      headers,
      body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
    })
  }

  let counter = 0
  const signup = async () => {
    const res = await call('/v1/auth/register', {
      method: 'POST',
      json: { email: `user${++counter}@test.com`, password: 'strong-pass-123' },
    })
    const body = (await res.json()) as { accessToken: string; user: { id: string; email: string } }
    return { ...body, cookie: refreshCookieOf(res) }
  }

  return {
    base,
    call,
    signup,
    clock,
    logs,
    components: system.components,
    stop: async () => {
      await app.stop(true)
      system.stop()
    },
  }
}

export function refreshCookieOf(res: Response): string {
  return (res.headers.get('set-cookie') ?? '').split(';')[0] ?? ''
}

export type Api = ReturnType<typeof startApi>
