const QUERY_MIN = 2
const QUERY_MAX = 100

export function normalizeQuery(raw: string): string | null {
  const query = raw.trim().replace(/\s+/g, ' ').toLowerCase()
  return query.length >= QUERY_MIN && query.length <= QUERY_MAX ? query : null
}
