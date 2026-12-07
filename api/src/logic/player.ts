import { FRESH_LINK_MS, PLAYABLE_STATUS, type ResolvedVideo } from '../models/player'

export function isPlayable(status: number): boolean {
  return PLAYABLE_STATUS.includes(status)
}

export function isLinkStale(resolved: ResolvedVideo, now: number): boolean {
  return now - resolved.resolvedAt > FRESH_LINK_MS
}
