import { expect, test } from 'bun:test'
import { loadConfig } from '../src/config'
import { Provider } from '../src/models/provider'
import { SECRET } from './support/harness'

test('safe defaults with only JWT_SECRET', () => {
  const config = loadConfig({ JWT_SECRET: SECRET })
  expect(config).toMatchObject({
    port: 3000,
    providers: ['demo'],
    videoHosts: [],
    upstream: {
      maxConcurrent: 2,
      minIntervalMs: 400,
      failureThreshold: 3,
      userAgent: 'nagare (+https://github.com/Mosarto/nagare)',
    },
    http: {
      rateLimit: { api: { capacity: 120, windowMs: 60_000 }, auth: { capacity: 10, windowMs: 60_000 } },
      trustProxy: false,
      corsOrigins: [],
      docs: true,
    },
  })
})

test('reads and normalizes variables', () => {
  const config = loadConfig({
    JWT_SECRET: SECRET,
    PORT: '8080',
    PROVIDERS: ' demo, demo ,',
    VIDEO_HOSTS: 'cdn.example.test, media.example.test,',
    TRUST_PROXY: '1',
    DOCS_ENABLED: 'false',
    CORS_ORIGINS: 'https://a.com, https://b.com,,',
    RATE_LIMIT_API: '30/10',
    UPSTREAM_TIMEOUT_MS: '',
  })
  expect(config).toMatchObject({
    port: 8080,
    providers: ['demo'],
    videoHosts: ['cdn.example.test', 'media.example.test'],
    upstream: { timeoutMs: 15_000 },
    http: {
      trustProxy: true,
      docs: false,
      corsOrigins: ['https://a.com', 'https://b.com'],
      rateLimit: { api: { capacity: 30, windowMs: 10_000 } },
    },
  })
  expect(loadConfig({ JWT_SECRET: SECRET, TRUST_PROXY: 'false' }).http.trustProxy).toBe(false)
})

test('puts every problem in a single message', () => {
  let message = ''
  try {
    loadConfig({
      JWT_SECRET: 'curto',
      PORT: 'abc',
      TRUST_PROXY: 'talvez',
      RATE_LIMIT_AUTH: '0/60',
      PROVIDERS: 'demo,invented',
    })
  } catch (error) {
    message = (error as Error).message
  }
  for (const problem of [
    'JWT_SECRET is required',
    'PORT must be an integer',
    'TRUST_PROXY must be true or false',
    'RATE_LIMIT_AUTH must look like',
    `PROVIDERS must list at least one of: ${Object.values(Provider).join(', ')}`,
  ]) {
    expect(message).toContain(problem)
  }
})

test('empty provider list and missing secret', () => {
  expect(() => loadConfig({ PROVIDERS: ',' })).toThrow(/PROVIDERS[\s\S]*JWT_SECRET/)
  expect(() => loadConfig({ JWT_SECRET: SECRET, PROVIDERS: ' , ' })).toThrow('PROVIDERS must list')
})
