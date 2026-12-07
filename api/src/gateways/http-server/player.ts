import { Elysia } from 'elysia'
import { contractToContentRef } from '../../adapters/catalog'
import { playerAccessToContract } from '../../adapters/player'
import type { Components } from '../../components'
import { contentParams, streamQuery } from '../../contract/in/catalog'
import { openPlayer, streamVideo } from '../../controllers/player'
import { type PlayerFailure, PlayerFailureKind } from '../../models/player'
import { Problem, providerProblem, valueOrThrow } from './problem'

function playerProblem(failure: PlayerFailure): Problem {
  if (failure.kind === PlayerFailureKind.Unauthorized)
    return new Problem(401, 'unauthorized', 'invalid stream token')
  if (failure.kind === PlayerFailureKind.NoDirectVideo)
    return new Problem(404, 'not_found', 'this player has no direct video')
  return providerProblem(failure)
}

export function playerRoutes(components: Components) {
  return new Elysia({ name: 'player', prefix: '/v1' })
    .get(
      '/players/:id',
      async ({ params, set }) => {
        set.headers['cache-control'] = 'no-store'
        const access = valueOrThrow(
          await openPlayer(contractToContentRef(params.id), components),
          playerProblem,
        )
        return playerAccessToContract(access, params.id)
      },
      {
        params: contentParams(),
        detail: {
          tags: ['Player'],
          summary: 'Open a player',
          description:
            'The `id` comes from `players` in `GET /v1/titles/{id}`. `direct`: `streamUrl` plays in a <video> ' +
            '(a fixed address; the real link is renewed for you). `iframe`: embed only; `iframeUrl` may be site-relative, in which ' +
            'case it resolves against the site origin.',
        },
      },
    )
    .get(
      '/stream/:id',
      async ({ params, query, request, set }) => {
        const video = valueOrThrow(
          await streamVideo(
            {
              player: contractToContentRef(params.id),
              token: query.t,
              range: request.headers.get('range'),
              ifRange: request.headers.get('if-range'),
              signal: request.signal,
            },
            components,
          ),
          playerProblem,
        )
        const headers = new Headers(set.headers as Record<string, string>)
        for (const [name, value] of Object.entries(video.headers)) headers.set(name, value)
        headers.set('cache-control', 'private, no-transform')
        return new Response(video.body, { status: video.status, headers })
      },
      {
        params: contentParams(),
        query: streamQuery(),
        detail: {
          tags: ['Player'],
          summary: 'Video of a player (proxy with Range)',
          description:
            'Use the `streamUrl` returned by `GET /v1/players/{id}`. Supports Range (seeking). ' +
            'If the real link expires, the API resolves a new one and carries on.',
        },
      },
    )
}
