export const SEARCH_MIN = 2
export const SEARCH_MAX = 100

export const normalizeQuery = (raw: string): string => raw.trim().replace(/\s+/g, ' ')

export const isSearchable = (query: string): boolean =>
  query.length >= SEARCH_MIN && query.length <= SEARCH_MAX
