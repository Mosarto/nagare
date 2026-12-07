export const MEDIA_SEEK_SEC = 10

export interface SessionInput {
  series: string
  episode: string | null
  image: string | null
}

export interface SessionMetadata {
  title: string
  artist: string
  album: string
  artwork: { src: string }[]
}

export function sessionMetadata({ series, episode, image }: SessionInput): SessionMetadata {
  return {
    title: episode ?? series,
    artist: episode ? series : '',
    album: 'Nagare',
    artwork: image ? [{ src: image }] : [],
  }
}

export interface PositionState {
  duration: number
  position: number
  playbackRate: number
}

export function positionState(duration: number, position: number, rate: number): PositionState | null {
  if (!Number.isFinite(duration) || duration <= 0) return null
  const safeRate = Number.isFinite(rate) && rate > 0 ? rate : 1
  const safePosition = Number.isFinite(position) ? Math.min(duration, Math.max(0, position)) : 0
  return { duration, position: safePosition, playbackRate: safeRate }
}

export const seekOffset = (details: { seekOffset?: number | null }, fallback: number): number =>
  typeof details.seekOffset === 'number' && details.seekOffset > 0 ? details.seekOffset : fallback
