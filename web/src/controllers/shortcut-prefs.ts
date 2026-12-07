import type { Components } from '../components'

type Needs = Pick<Components, 'storage'>

export const getShortcutsEnabled = (components: Needs): boolean =>
  components.storage.read('shortcutsEnabled') !== false

export function setShortcutsEnabled(enabled: boolean, components: Needs): boolean {
  if (enabled) components.storage.remove('shortcutsEnabled')
  else components.storage.write('shortcutsEnabled', false)
  return enabled
}
