import { expect, mock, test } from 'bun:test'
import { type Components, startSystem } from '../../src/components'
import { loadConfig } from '../../src/config'
import { openPlayer, streamVideo } from '../../src/controllers/player'
import { ok } from '../../src/models/either'
import type { VideoSource } from '../../src/models/player'
import { SECRET, TestClock } from '../support/harness'

test('the stale link failed, but another request already renewed it: uses the new link without asking the provider again', async () => {
  const clock = new TestClock()
  const player = { provider: 'demo', key: '1' }
  let links = 0
  const video = mock(async () =>
    ok<VideoSource>({
      kind: 'direct',
      url: `https://cdn.video.test/v${++links}.mp4`,
      headers: {},
    }),
  )
  let components = {} as Components
  const fetchImpl = (async (url: string) => {
    if (!url.endsWith('/v1.mp4')) return new Response('video')
    components.cache.delete('demo:video:1')
    await openPlayer(player, components)
    return new Response('expirado', { status: 403 })
  }) as unknown as typeof fetch
  const system = startSystem(
    loadConfig({ JWT_SECRET: SECRET, DB_PATH: ':memory:', VIDEO_HOSTS: 'video.test' }),
    {
      clock,
      logger: () => {},
      fetch: fetchImpl,
    },
  )
  components = { ...system.components, providers: { demo: { ...system.components.providers.demo, video } } }

  const access = await openPlayer(player, components)
  if (!access.ok || access.value.kind !== 'direct') throw new Error('expected a direct video')
  clock.advance(60_000)
  const stream = await streamVideo(
    { player, token: access.value.token, range: null, ifRange: null },
    components,
  )
  expect(stream).toMatchObject({ ok: true, value: { status: 200 } })
  expect(video).toHaveBeenCalledTimes(2)
  system.stop()
})
