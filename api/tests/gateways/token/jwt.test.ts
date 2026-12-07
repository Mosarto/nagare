import { describe, expect, test } from 'bun:test'
import { SignJWT } from 'jose'
import {
  createTokenKey,
  issueAccessToken,
  issueStreamToken,
  verifyAccessToken,
  verifyStreamToken,
} from '../../../src/gateways/token/jwt'
import type { ContentRef } from '../../../src/models/content'
import { SECRET } from '../../support/harness'

const options = { secret: SECRET, issuer: 'nagare-api', accessTtlSec: 900, streamTtlSec: 3600 }
const tokens = createTokenKey(options)
const player = (key: string): ContentRef => ({ provider: 'demo', key })

describe('JWT tokens', () => {
  test('access token: issues and verifies', async () => {
    const { token, expiresInSec } = await issueAccessToken('u1', tokens)
    expect(expiresInSec).toBe(900)
    expect(await verifyAccessToken(token, tokens)).toBe('u1')
  })

  test('a stream token only works for its own player (provider + key) and does not open the API', async () => {
    const { token, expiresInSec } = await issueStreamToken(player('40757'), tokens)
    expect(expiresInSec).toBe(3600)
    expect(await verifyStreamToken(token, player('40757'), tokens)).toBe(true)
    expect(await verifyStreamToken(token, player('40756'), tokens)).toBe(false)
    expect(await verifyStreamToken(token, { provider: 'outro', key: '40757' } as never, tokens)).toBe(false)
    expect(await verifyAccessToken(token, tokens)).toBeNull()
  })

  test('an access token does not work as a stream token', async () => {
    const { token } = await issueAccessToken('u1', tokens)
    expect(await verifyStreamToken(token, player('1'), tokens)).toBe(false)
  })

  test('a signature from another secret, garbage, a token without sub and an expired one are refused', async () => {
    const other = createTokenKey({ ...options, secret: `${SECRET}-outro` })
    expect(await verifyAccessToken((await issueAccessToken('u1', other)).token, tokens)).toBeNull()
    expect(await verifyAccessToken('lixo', tokens)).toBeNull()
    const noSub = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer('nagare-api')
      .setAudience('nagare-api')
      .setExpirationTime('1m')
      .sign(new TextEncoder().encode(SECRET))
    expect(await verifyAccessToken(noSub, tokens)).toBeNull()
    const expired = createTokenKey({ ...options, accessTtlSec: -10 })
    expect(await verifyAccessToken((await issueAccessToken('u1', expired)).token, tokens)).toBeNull()
  })
})
