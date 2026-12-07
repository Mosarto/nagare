export function newId(): string {
  return Bun.randomUUIDv7()
}

export function newRefreshToken(): { raw: string; hash: string } {
  const raw = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url')
  return { raw, hash: hashRefreshToken(raw) }
}

export function hashRefreshToken(raw: string): string {
  return new Bun.CryptoHasher('sha256').update(raw).digest('hex')
}
