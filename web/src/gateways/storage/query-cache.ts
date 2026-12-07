import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { del, get, set } from 'idb-keyval'

export const CACHE_KEY = 'nagare:query-cache'

export const createQueryPersister = () =>
  createAsyncStoragePersister({
    key: CACHE_KEY,
    throttleTime: 2000,
    storage: {
      getItem: (key) => get<string>(key).then((value) => value ?? null),
      setItem: (key, value) => set(key, value),
      removeItem: (key) => del(key),
    },
  })
