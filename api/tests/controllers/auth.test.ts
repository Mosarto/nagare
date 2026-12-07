import { expect, spyOn, test } from 'bun:test'
import { startSystem } from '../../src/components'
import { loadConfig } from '../../src/config'
import { purgeExpiredSessions, registerUser, rotateSession } from '../../src/controllers/auth'
import { getSearchHits } from '../../src/controllers/catalog'
import * as userDb from '../../src/db/user'
import { createPasswordHasher } from '../../src/gateways/password/argon2'
import { err } from '../../src/models/either'
import { SECRET, TestClock } from '../support/harness'

const config = loadConfig({ JWT_SECRET: SECRET, DB_PATH: ':memory:', JWT_REFRESH_TTL_SEC: '3600' })
const start = (clock = new TestClock()) =>
  startSystem(config, {
    clock,
    logger: () => {},
    hasher: createPasswordHasher({ memoryCost: 1024, timeCost: 1 }),
  })

test('sign-up: an invalid email and an invalid password are failures as values', async () => {
  const { components, stop } = start()
  expect(await registerUser({ email: 'broken', password: 'strong-pass-1' }, components)).toEqual(
    err('invalid-email'),
  )
  expect(await registerUser({ email: 'a@b.com', password: 'curta' }, components)).toEqual(
    err('invalid-password'),
  )
  stop()
})

test('simultaneous sign-ups with the same email: the unique index of the database decides', async () => {
  const { components, stop } = start()
  const select = spyOn(userDb, 'selectUserByEmail').mockReturnValue(null)
  const credentials = { email: 'a@b.com', password: 'strong-pass-1' }
  expect((await registerUser(credentials, components)).ok).toBe(true)
  expect(await registerUser(credentials, components)).toEqual(err('email-taken'))
  select.mockRestore()
  stop()
})

test('the purge deletes only expired refresh tokens', async () => {
  const clock = new TestClock()
  const { components, stop } = start(clock)
  const first = await registerUser({ email: 'a@b.com', password: 'strong-pass-1' }, components)
  clock.advance(30 * 60_000)
  const second = await registerUser({ email: 'c@d.com', password: 'strong-pass-1' }, components)
  if (!first.ok || !second.ok) throw new Error('sign-up failed')
  clock.advance(31 * 60_000)
  expect(purgeExpiredSessions(components)).toBe(1)
  expect(await rotateSession(first.value.refreshToken, components)).toEqual(err('invalid-refresh-token'))
  expect((await rotateSession(second.value.refreshToken, components)).ok).toBe(true)
  stop()
})

test('a search called directly with a short query reaches no provider', async () => {
  const { components, stop } = start()
  expect(await getSearchHits(' a ', components)).toEqual(err({ kind: 'invalid-query' }))
  stop()
})
