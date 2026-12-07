import type { PlayerContract } from '../contract/out/player'
import { type PlayerAccess, VideoKind } from '../models/player'

export function playerAccessToContract(access: PlayerAccess, id: string): PlayerContract {
  if (access.kind === VideoKind.Iframe) return { type: 'iframe', iframeUrl: access.url }
  return {
    type: 'direct',
    streamUrl: `/v1/stream/${id}?t=${encodeURIComponent(access.token)}`,
    expiresIn: access.expiresInSec,
  }
}
