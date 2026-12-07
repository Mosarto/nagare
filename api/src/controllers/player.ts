import type { Components } from '../components'
import { discardVideo, fetchVideo } from '../gateways/http-client/video'
import { issueStreamToken, verifyStreamToken } from '../gateways/token/jwt'
import { isLinkStale, isPlayable } from '../logic/player'
import { resolveRef } from '../logic/provider'
import { VIDEO_POLICY } from '../models/cache'
import type { ContentRef, ContentRefInput } from '../models/content'
import { err, ok } from '../models/either'
import {
  type PlayerAccess,
  PlayerFailureKind,
  type PlayerResult,
  type ResolvedVideo,
  type StreamRequest,
  VideoKind,
  type VideoRequest,
  type VideoResponse,
} from '../models/player'
import { ProviderFailureKind, type ProviderOutcome } from '../models/provider'

type Resolving = Pick<Components, 'providers' | 'cache' | 'clock'>

export async function openPlayer(
  input: ContentRefInput,
  components: Components,
): Promise<PlayerResult<PlayerAccess>> {
  const player = resolveRef(input, components.providerOrder)
  if (!player) return err({ kind: ProviderFailureKind.NotFound })
  const resolved = await resolveVideo(player, components)
  if (!resolved.ok) return resolved
  const { source } = resolved.value
  if (source.kind === VideoKind.Iframe) return ok({ kind: VideoKind.Iframe, url: source.url })
  const grant = await issueStreamToken(player, components.tokens)
  return ok({ kind: VideoKind.Direct, token: grant.token, expiresInSec: grant.expiresInSec })
}

export async function streamVideo(
  request: StreamRequest,
  components: Components,
): Promise<PlayerResult<VideoResponse>> {
  const { providerOrder, tokens, clock } = components
  const player = resolveRef(request.player, providerOrder)
  if (!player || !(await verifyStreamToken(request.token, player, tokens)))
    return err({ kind: PlayerFailureKind.Unauthorized })

  let resolved = await resolveVideo(player, components)
  if (!resolved.ok) return resolved
  let response = await fetchResolved(resolved.value, request, components)
  if (!response.ok) return response

  if (!isPlayable(response.value.status) && isLinkStale(resolved.value, clock.now())) {
    await discardVideo(response.value)
    const current = await resolveVideo(player, components)
    resolved =
      current.ok && current.value.resolvedAt > resolved.value.resolvedAt
        ? current
        : await renewVideo(player, components)
    if (!resolved.ok) return resolved
    response = await fetchResolved(resolved.value, request, components)
    if (!response.ok) return response
  }

  if (!isPlayable(response.value.status)) {
    await discardVideo(response.value)
    return err({
      kind: ProviderFailureKind.Failed,
      reason: `video origin answered ${response.value.status}`,
    })
  }
  return response
}

function resolveVideo(
  player: ContentRef,
  { providers, cache, clock }: Resolving,
): Promise<ProviderOutcome<ResolvedVideo>> {
  return cache.getOrLoad(
    videoKey(player),
    async () => {
      const source = await providers[player.provider].video(player.key)
      return source.ok ? ok({ source: source.value, resolvedAt: clock.now() }) : source
    },
    VIDEO_POLICY,
  )
}

function renewVideo(player: ContentRef, components: Resolving): Promise<ProviderOutcome<ResolvedVideo>> {
  components.cache.delete(videoKey(player))
  return resolveVideo(player, components)
}

function fetchResolved(
  { source }: ResolvedVideo,
  request: VideoRequest,
  { video }: Pick<Components, 'video'>,
): Promise<PlayerResult<VideoResponse>> {
  if (source.kind !== VideoKind.Direct) return Promise.resolve(err({ kind: PlayerFailureKind.NoDirectVideo }))
  return fetchVideo(source, request, video)
}

function videoKey(player: ContentRef): string {
  return `${player.provider}:video:${player.key}`
}
