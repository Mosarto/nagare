import type { PlayerContract } from '../contract/in/player'
import type { Player } from '../models/content'

export const contractToPlayer = (contract: PlayerContract): Player =>
  contract.type === 'direct'
    ? { type: 'direct', streamUrl: contract.streamUrl, expiresInSec: contract.expiresIn }
    : { type: 'iframe', iframeUrl: contract.iframeUrl }
