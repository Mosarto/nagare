import type { Components } from '../components'
import type { Player } from '../models/content'
import type { Outcome } from '../models/ports'

export const openPlayer = (id: string, components: Pick<Components, 'content'>): Outcome<Player> =>
  components.content.player(id)
