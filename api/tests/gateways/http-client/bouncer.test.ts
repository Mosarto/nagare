import { describe, expect, test } from 'bun:test'
import { Bouncer } from '../../../src/gateways/http-client/bouncer'
import { UpstreamNotFound, UpstreamUnavailable } from '../../../src/gateways/http-client/errors'
import { TestClock } from '../../support/harness'

const base = {
  maxConcurrent: 2,
  minIntervalMs: 0,
  maxQueue: 10,
  failureThreshold: 2,
  cooldownMs: 1000,
  maxCooldownMs: 3000,
}
const blocked = () => Promise.reject(new UpstreamUnavailable('origem com 5xx', 1))

function setup(options: Partial<typeof base> = {}) {
  const clock = new TestClock()
  return { clock, bouncer: new Bouncer({ ...base, ...options }, clock) }
}

describe('Bouncer: concurrency and spacing', () => {
  test('never goes over maxConcurrent', async () => {
    const { bouncer } = setup()
    let running = 0
    let peak = 0
    const task = async () => {
      peak = Math.max(peak, ++running)
      await Bun.sleep(5)
      running--
    }
    await Promise.all(Array.from({ length: 6 }, () => bouncer.run(task)))
    expect(peak).toBe(2)
  })

  test('spaces out the start of the requests', async () => {
    const { bouncer } = setup({ minIntervalMs: 20 })
    const starts: number[] = []
    await Promise.all([1, 2, 3].map(() => bouncer.run(async () => void starts.push(performance.now()))))
    expect((starts[2] as number) - (starts[0] as number)).toBeGreaterThanOrEqual(38)
  })

  test('a full queue refuses at once', async () => {
    const { bouncer } = setup({ maxConcurrent: 1, maxQueue: 1 })
    const slow = bouncer.run(() => Bun.sleep(10))
    const queued = bouncer.run(async () => 'ok')
    await expect(bouncer.run(async () => 'x')).rejects.toThrow('queue is full')
    await Promise.all([slow, queued])
  })
})

describe('Bouncer: circuit breaker', () => {
  test('opens after N failures in a row and answers without calling the origin', async () => {
    const { bouncer } = setup()
    await expect(bouncer.run(blocked)).rejects.toThrow('origem com 5xx')
    await expect(bouncer.run(blocked)).rejects.toThrow('origem com 5xx')
    let called = false
    const err = await bouncer.run(async () => (called = true)).catch((e) => e)
    expect(called).toBe(false)
    expect(err).toBeInstanceOf(UpstreamUnavailable)
    expect(err.retryAfterSec).toBe(1)
    expect(bouncer.health()).toMatchObject({ state: 'open', retryAfterSec: 1 })
  })

  test('a success resets the failure count', async () => {
    const { bouncer } = setup()
    await expect(bouncer.run(blocked)).rejects.toThrow()
    await bouncer.run(async () => 'ok')
    await expect(bouncer.run(blocked)).rejects.toThrow()
    expect(bouncer.health().state).toBe('closed')
  })

  test('ordinary errors (404) do not count as an origin failure', async () => {
    const { bouncer } = setup()
    for (let i = 0; i < 3; i++)
      await expect(bouncer.run(() => Promise.reject(new UpstreamNotFound('x')))).rejects.toThrow()
    expect(bouncer.health().state).toBe('closed')
  })

  test('half-open: one probe at a time; a success closes it', async () => {
    const { bouncer, clock } = setup()
    await expect(bouncer.run(blocked)).rejects.toThrow()
    await expect(bouncer.run(blocked)).rejects.toThrow()
    clock.advance(1000)
    expect(bouncer.health().state).toBe('half-open')
    const probe = bouncer.run(() => Bun.sleep(5).then(() => 'ok'))
    await expect(bouncer.run(async () => 'x')).rejects.toThrow('probing')
    expect(await probe).toBe('ok')
    expect(bouncer.health()).toMatchObject({ state: 'closed', retryAfterSec: 0 })
  })

  test('half-open: a failure reopens with the cooldown doubled (up to the maximum)', async () => {
    const { bouncer, clock } = setup()
    await expect(bouncer.run(blocked)).rejects.toThrow()
    await expect(bouncer.run(blocked)).rejects.toThrow()
    for (const expected of [2, 3, 3]) {
      clock.advance(3000)
      await expect(bouncer.run(blocked)).rejects.toThrow('origem com 5xx')
      expect(bouncer.health()).toMatchObject({ state: 'open', retryAfterSec: expected })
    }
  })

  test('half-open: a 404 on the probe proves the origin is alive', async () => {
    const { bouncer, clock } = setup()
    await expect(bouncer.run(blocked)).rejects.toThrow()
    await expect(bouncer.run(blocked)).rejects.toThrow()
    clock.advance(1000)
    await expect(bouncer.run(() => Promise.reject(new UpstreamNotFound('x')))).rejects.toThrow()
    expect(bouncer.health().state).toBe('closed')
  })

  test('half-open with a full queue releases the probe', async () => {
    const { bouncer, clock } = setup({ maxConcurrent: 1, maxQueue: 1 })
    await expect(bouncer.run(blocked)).rejects.toThrow()
    await expect(bouncer.run(blocked)).rejects.toThrow()
    clock.advance(1000)
    ;(bouncer as unknown as { queue: unknown[] }).queue.push(() => {})
    await expect(bouncer.run(async () => 'x')).rejects.toThrow('queue is full')
    ;(bouncer as unknown as { queue: unknown[] }).queue.length = 0
    expect(await bouncer.run(async () => 'ok')).toBe('ok')
  })
})

describe('Bouncer: trips and queued requests', () => {
  const tripped = (retryAfter = 1) =>
    Promise.reject(new UpstreamUnavailable('cloudflare', retryAfter, { trip: true }))

  test('an explicit block (trip) opens on the first failure', async () => {
    const { bouncer } = setup({ failureThreshold: 5 })
    await expect(bouncer.run(() => tripped())).rejects.toThrow('cloudflare')
    expect(bouncer.health().state).toBe('open')
  })

  test('the Retry-After of the origin stretches the cooldown, capped at the maximum', async () => {
    const { bouncer } = setup()
    await expect(bouncer.run(() => tripped(2))).rejects.toThrow()
    expect(bouncer.health().retryAfterSec).toBe(2)
    const other = setup()
    await expect(other.bouncer.run(() => tripped(60))).rejects.toThrow()
    expect(other.bouncer.health().retryAfterSec).toBe(3)
  })

  test('an in-flight request that succeeds after the circuit opened does not close it', async () => {
    const { bouncer } = setup()
    let finish = () => {}
    const slow = bouncer.run(() => new Promise<void>((resolve) => (finish = resolve)))
    await expect(bouncer.run(() => tripped())).rejects.toThrow()
    finish()
    await slow
    expect(bouncer.health().state).toBe('open')
  })

  test('a probe refused in the queue (the circuit reopened) does not lock half-open forever', async () => {
    const { bouncer, clock } = setup({ maxConcurrent: 1 })
    let fail = (_: Error) => {}
    const old = bouncer.run(() => new Promise((_, reject) => (fail = reject)))
    await Bun.sleep(0)
    ;(bouncer as unknown as { state: string }).state = 'open'
    clock.advance(1000)
    const probe = bouncer.run(async () => 'x').catch((error: Error) => error.message)
    fail(new UpstreamUnavailable('cloudflare', 1, { trip: true }))
    await expect(old).rejects.toThrow('cloudflare')
    expect(await probe).toBe('upstream circuit is open')
    clock.advance(60_000)
    expect(await bouncer.run(async () => 'ok')).toBe('ok')
  })

  test('the circuit opens with requests queued: the queue is refused without reaching the origin', async () => {
    const { bouncer } = setup({ maxConcurrent: 1 })
    let fail = (_: Error) => {}
    const first = bouncer.run(() => new Promise((_, reject) => (fail = reject)))
    let called = false
    const queued = bouncer
      .run(async () => {
        called = true
      })
      .catch((error: Error) => error.message)
    await Bun.sleep(0)
    fail(new UpstreamUnavailable('cloudflare', 1, { trip: true }))
    await expect(first).rejects.toThrow('cloudflare')
    expect(await queued).toBe('upstream circuit is open')
    expect(called).toBe(false)
  })
})
