export const PREFETCH_DWELL_MS = 200
export const PREFETCH_MAX_IN_FLIGHT = 1
export const PREFETCH_MAX_PER_MINUTE = 10
export const PREFETCH_WINDOW_MS = 60_000
export const PREFETCH_BACKOFF_MS = 60_000

export interface PrefetchState {
  inFlight: number
  starts: readonly number[]
  blockedUntil: number
}

export const IDLE_PREFETCH: PrefetchState = { inFlight: 0, starts: [], blockedUntil: 0 }

const recent = (state: PrefetchState, now: number): number[] =>
  state.starts.filter((at) => now - at < PREFETCH_WINDOW_MS)

export const canPrefetch = (state: PrefetchState, now: number): boolean =>
  state.inFlight < PREFETCH_MAX_IN_FLIGHT &&
  now >= state.blockedUntil &&
  recent(state, now).length < PREFETCH_MAX_PER_MINUTE

export const startPrefetch = (state: PrefetchState, now: number): PrefetchState => ({
  ...state,
  inFlight: state.inFlight + 1,
  starts: [...recent(state, now), now],
})

export const finishPrefetch = (state: PrefetchState): PrefetchState => ({
  ...state,
  inFlight: Math.max(0, state.inFlight - 1),
})

export const blockPrefetch = (
  state: PrefetchState,
  now: number,
  waitMs = PREFETCH_BACKOFF_MS,
): PrefetchState => ({
  ...state,
  blockedUntil: Math.max(state.blockedUntil, now + waitMs),
})

export const isFresh = (updatedAt: number, now: number, staleMs: number): boolean =>
  updatedAt > 0 && now - updatedAt < staleMs
