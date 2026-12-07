import { expect, test } from 'bun:test'
import { restoreSession } from '../../src/controllers/auth'
import { createAuthGateway } from '../../src/gateways/http-client/auth'
import { createHttpClient } from '../../src/gateways/http-client/client'
import { createRefresher } from '../../src/gateways/http-client/refresh'
import { fakeFetch, json } from '../support/fake-fetch'
import { fakeComponents, memoryStorage } from '../support/fakes'

test('two simultaneous session restores (StrictMode) send one refresh request', async () => {
  const fake = fakeFetch([
    async () => {
      await new Promise((resolve) => setTimeout(resolve, 5))
      return json({ user: { id: 'u', email: 'a@b.co', createdAt: 1 }, accessToken: 't', expiresIn: 900 })
    },
  ])
  const http = createHttpClient({ fetch: fake.send, now: () => 0 })
  const auth = createAuthGateway({ http, refresher: createRefresher(http, null) })
  const components = fakeComponents({ auth, storage: memoryStorage({ signedInHint: true }) })
  const [first, second] = await Promise.all([restoreSession(components), restoreSession(components)])
  expect(fake.calls).toHaveLength(1)
  expect(first).toEqual(second)
  expect(first).toMatchObject({ ok: true, value: { id: 'u' } })
})
