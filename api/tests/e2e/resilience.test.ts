import { afterEach, describe, expect, test } from 'bun:test'
import { fakeOrigin } from '../support/fake-origin'
import { startApi } from '../support/harness'

const running: Array<{ stop: () => Promise<void> }> = []
afterEach(async () => {
  for (const api of running.splice(0)) await api.stop()
})

function setup() {
  const fake = fakeOrigin()
  const api = startApi({
    env: { UPSTREAM_FAILURE_THRESHOLD: '2', UPSTREAM_COOLDOWN_MS: '1000' },
    origin: fake.origin,
  })
  running.push(api)
  return { fake, api, get: (path: string) => api.call(path) }
}

describe('origin failures', () => {
  test('5xx answers are 503 with Retry-After; repeated ones open the circuit and stop reaching the origin', async () => {
    const { fake, api, get } = setup()
    fake.state.failure = 500
    const first = await get('/v1/titles/demo:ember-courier')
    expect(first.status).toBe(503)
    expect(first.headers.get('retry-after')).toBe('30')
    expect((await get('/v1/titles/demo:moss-and-metal')).status).toBe(503)

    const reached = fake.state.hits.size
    const third = await get('/v1/catalog/movies')
    expect(third.status).toBe(503)
    expect((await third.json()).detail).toBe('no provider can answer right now')
    expect(fake.state.hits.size).toBe(reached)
    expect(
      api.logs.some((l) => l.msg === 'provider failure' && l.reason === 'upstream circuit is open'),
    ).toBe(true)

    const ready = await (await api.call('/health/ready')).json()
    expect(ready.providers.demo.state).toBe('open')
  })

  test('the circuit closes again after the cooldown, once a probe succeeds', async () => {
    const { fake, api, get } = setup()
    fake.state.failure = 500
    await get('/v1/titles/demo:ember-courier')
    await get('/v1/titles/demo:moss-and-metal')
    fake.state.failure = null
    expect((await get('/v1/titles/demo:ember-courier')).status).toBe(503)
    api.clock.advance(31_000)
    expect((await get('/v1/titles/demo:ember-courier')).status).toBe(200)
    const ready = await (await api.call('/health/ready')).json()
    expect(ready.providers.demo.state).toBe('closed')
  })

  test('the stale cache keeps answering during an outage (stale-if-error)', async () => {
    const { fake, api, get } = setup()
    expect((await get('/v1/home')).status).toBe(200)
    fake.state.failure = 500
    api.clock.advance(6 * 60_000)
    expect((await get('/v1/home')).status).toBe(200)
    expect((await get('/v1/titles/demo:ember-courier')).status).toBe(503)
  })

  test('an origin that cannot be reached is 503', async () => {
    const { fake, get } = setup()
    fake.state.failure = 'unreachable'
    const res = await get('/v1/home')
    expect(res.status).toBe(503)
    expect(res.headers.get('retry-after')).toBe('15')
  })

  test('an unexpected status from the origin is 502 and does not open the circuit', async () => {
    const { fake, api, get } = setup()
    fake.state.failure = 302
    expect((await get('/v1/titles/demo:ember-courier')).status).toBe(502)
    expect((await get('/v1/titles/demo:moss-and-metal')).status).toBe(502)
    expect((await get('/v1/titles/demo:copper-kite-league')).status).toBe(502)
    const ready = await (await api.call('/health/ready')).json()
    expect(ready.providers.demo.state).toBe('closed')
  })

  test('a missing title is cached as not found for a short while', async () => {
    const { fake, get } = setup()
    expect((await get('/v1/titles/demo:nothing-here')).status).toBe(404)
    expect((await get('/v1/titles/demo:nothing-here')).status).toBe(404)
    expect(fake.hits('/titles/nothing-here')).toBe(1)
  })
})
