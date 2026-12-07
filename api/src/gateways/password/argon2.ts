export interface PasswordHasher {
  memoryCost: number
  timeCost: number
  dummy: Promise<string>
}

export function createPasswordHasher(cost = { memoryCost: 19_456, timeCost: 2 }): PasswordHasher {
  return { ...cost, dummy: Bun.password.hash(crypto.randomUUID(), { algorithm: 'argon2id', ...cost }) }
}

export function hashPassword(password: string, hasher: PasswordHasher): Promise<string> {
  return Bun.password.hash(password, {
    algorithm: 'argon2id',
    memoryCost: hasher.memoryCost,
    timeCost: hasher.timeCost,
  })
}

export async function verifyPassword(
  password: string,
  hash: string | null,
  hasher: PasswordHasher,
): Promise<boolean> {
  const matches = await Bun.password.verify(password, hash ?? (await hasher.dummy))
  return hash !== null && matches
}
