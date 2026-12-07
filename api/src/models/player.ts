import type { ContentRefInput } from './content'
import type { Either } from './either'
import type { ProviderFailure } from './provider'

export const VideoKind = { Direct: 'direct', Iframe: 'iframe' } as const
export type VideoKind = (typeof VideoKind)[keyof typeof VideoKind]

export type VideoSource =
  | {
      kind: typeof VideoKind.Direct
      url: string
      headers: Readonly<Record<string, string>>
    }
  | { kind: typeof VideoKind.Iframe; url: string }

export type DirectVideo = Extract<VideoSource, { kind: typeof VideoKind.Direct }>

export interface ResolvedVideo {
  source: VideoSource
  resolvedAt: number
}

export const FRESH_LINK_MS = 30_000
export const PLAYABLE_STATUS: readonly number[] = [200, 206, 416]

export interface VideoRequest {
  range: string | null
  ifRange: string | null
  signal?: AbortSignal
}

export interface VideoResponse {
  status: number
  headers: Readonly<Record<string, string>>
  body: ReadableStream<Uint8Array> | null
}

export interface StreamRequest extends VideoRequest {
  player: ContentRefInput
  token: string
}

export type PlayerAccess =
  | { kind: typeof VideoKind.Direct; token: string; expiresInSec: number }
  | { kind: typeof VideoKind.Iframe; url: string }

export const PlayerFailureKind = {
  Unauthorized: 'unauthorized',
  NoDirectVideo: 'no-direct-video',
} as const

export type PlayerFailure =
  | ProviderFailure
  | { kind: typeof PlayerFailureKind.Unauthorized }
  | { kind: typeof PlayerFailureKind.NoDirectVideo }

export type PlayerResult<T> = Either<PlayerFailure, T>
