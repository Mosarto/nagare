import type { StorageGateway, StoredValues } from '../../models/ports'

const PREFIX = 'nagare:'

export function createLocalStorageGateway(
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
): StorageGateway {
  return {
    read<K extends keyof StoredValues>(key: K): StoredValues[K] | null {
      try {
        const raw = storage.getItem(PREFIX + key)
        return raw === null ? null : (JSON.parse(raw) as StoredValues[K])
      } catch {
        return null
      }
    },
    write(key, value) {
      try {
        storage.setItem(PREFIX + key, JSON.stringify(value))
      } catch {
        return
      }
    },
    remove(key) {
      try {
        storage.removeItem(PREFIX + key)
      } catch {
        return
      }
    },
  }
}
