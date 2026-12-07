import { DEFAULT_PRIMARY } from '../models/theme'

export function normalizeHex(input: string): string | null {
  const value = input.trim().toLowerCase()
  if (/^#[0-9a-f]{6}$/.test(value)) return value
  if (/^#[0-9a-f]{3}$/.test(value)) return `#${[1, 2, 3].map((i) => (value[i] as string).repeat(2)).join('')}`
  return null
}

export const primaryOrDefault = (stored: string | null): string =>
  (stored && normalizeHex(stored)) || DEFAULT_PRIMARY
