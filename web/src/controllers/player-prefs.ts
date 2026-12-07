import type { Components } from '../components'
import { sanitizePrefs } from '../logic/player'
import type { PlayerPrefs } from '../models/player-prefs'

type Needs = Pick<Components, 'storage'>

export const getPlayerPrefs = (components: Needs): PlayerPrefs =>
  sanitizePrefs(components.storage.read('playerPrefs'))

export function updatePlayerPrefs(patch: Partial<PlayerPrefs>, components: Needs): PlayerPrefs {
  const next = sanitizePrefs({ ...getPlayerPrefs(components), ...patch })
  components.storage.write('playerPrefs', next)
  return next
}
