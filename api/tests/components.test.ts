import { expect, spyOn, test } from 'bun:test'
import { startSystem } from '../src/components'
import { loadConfig } from '../src/config'
import { err, ok } from '../src/models/either'
import type { ProviderOutcome } from '../src/models/provider'
import { SECRET } from './support/harness'

const config = loadConfig({ JWT_SECRET: SECRET, DB_PATH: ':memory:' })

test('production defaults: real clock, JSON logger and a warning when a refresh fails', async () => {
  const log = spyOn(console, 'log').mockImplementation(() => {})
  const { components, stop } = startSystem(config)
  expect(Math.abs(components.clock.now() - Date.now())).toBeLessThan(1000)
  const expired = { ttlMs: -1, staleMs: 60_000 }
  await components.cache.getOrLoad('k', async () => ok('velho'), expired)
  const down: ProviderOutcome<string> = err({ kind: 'failed', reason: 'fora' })
  expect(await components.cache.getOrLoad('k', async () => down, expired)).toEqual(ok('velho'))
  await Bun.sleep(0)
  const line = JSON.parse(log.mock.calls.at(-1)?.[0] as string)
  expect(line).toMatchObject({
    level: 'warn',
    msg: 'background refresh failed',
    key: 'k',
    time: expect.any(String),
  })
  log.mockRestore()
  stop()
})

test('a request without a known IP (app.handle, no server) uses "unknown" in the rate limit key', async () => {
  const { app, stop } = startSystem(config, { logger: () => {} })
  const res = await app.handle(new Request('http://localhost/v1/home'))
  expect(res.headers.get('ratelimit-remaining')).toBe('119')
  stop()
})
