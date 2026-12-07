import { jwtVerify, SignJWT } from 'jose'
import type { ContentRef } from '../../models/content'

export interface TokenKey {
  key: Uint8Array
  issuer: string
  accessTtlSec: number
  streamTtlSec: number
}

export interface IssuedToken {
  token: string
  expiresInSec: number
}

const ALG = 'HS256'
const AUDIENCE = { access: 'nagare-api', stream: 'nagare-stream' } as const
const VIEWER = 'viewer'

export function createTokenKey(options: {
  secret: string
  issuer: string
  accessTtlSec: number
  streamTtlSec: number
}): TokenKey {
  return {
    key: new TextEncoder().encode(options.secret),
    issuer: options.issuer,
    accessTtlSec: options.accessTtlSec,
    streamTtlSec: options.streamTtlSec,
  }
}

export async function issueAccessToken(userId: string, tokens: TokenKey): Promise<IssuedToken> {
  return {
    token: await sign(userId, AUDIENCE.access, tokens.accessTtlSec, {}, tokens),
    expiresInSec: tokens.accessTtlSec,
  }
}

export async function verifyAccessToken(token: string, tokens: TokenKey): Promise<string | null> {
  return (await verify(token, AUDIENCE.access, tokens))?.sub ?? null
}

export async function issueStreamToken(player: ContentRef, tokens: TokenKey): Promise<IssuedToken> {
  const claims = { pid: playerClaim(player) }
  return {
    token: await sign(VIEWER, AUDIENCE.stream, tokens.streamTtlSec, claims, tokens),
    expiresInSec: tokens.streamTtlSec,
  }
}

export async function verifyStreamToken(
  token: string,
  player: ContentRef,
  tokens: TokenKey,
): Promise<boolean> {
  return (await verify(token, AUDIENCE.stream, tokens))?.pid === playerClaim(player)
}

const playerClaim = (player: ContentRef) => `${player.provider}:${player.key}`

function sign(
  subject: string,
  audience: string,
  ttlSec: number,
  claims: Record<string, string>,
  tokens: TokenKey,
) {
  return new SignJWT(claims)
    .setProtectedHeader({ alg: ALG, typ: 'JWT' })
    .setSubject(subject)
    .setIssuer(tokens.issuer)
    .setAudience(audience)
    .setIssuedAt()
    .setJti(crypto.randomUUID())
    .setExpirationTime(`${ttlSec}s`)
    .sign(tokens.key)
}

async function verify(token: string, audience: string, tokens: TokenKey) {
  try {
    const { payload } = await jwtVerify(token, tokens.key, {
      issuer: tokens.issuer,
      audience,
      algorithms: [ALG],
    })
    return payload.sub ? { sub: payload.sub, pid: payload.pid } : null
  } catch {
    return null
  }
}
