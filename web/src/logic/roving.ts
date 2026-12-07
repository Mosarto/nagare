export const ROVING_PAGE_STEP = 10

export function rovingTarget(key: string, index: number, count: number, columns: number): number | null {
  const last = count - 1
  const moves: Record<string, number> = {
    ArrowLeft: index - 1,
    ArrowRight: index + 1,
    ArrowUp: index - columns,
    ArrowDown: index + columns,
    PageUp: index - ROVING_PAGE_STEP,
    PageDown: index + ROVING_PAGE_STEP,
    Home: 0,
    End: last,
  }
  if (!(key in moves)) return null
  return Math.min(last, Math.max(0, moves[key] as number))
}
