import { describe, expect, test } from 'bun:test'
import { createLocalStorageGateway } from '../../../src/gateways/storage/local-storage'
import { EMPTY_TRACKING } from '../../../src/models/tracking'

function fakeStorage(overrides: Partial<Storage> = {}) {
  const data = new Map<string, string>()
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
    ...overrides,
  }
  return { data, storage }
}

describe('local storage gateway', () => {
  test('values round trip under a namespaced key', () => {
    const { data, storage } = fakeStorage()
    const gateway = createLocalStorageGateway(storage)
    gateway.write('primaryColor', '#112233')
    gateway.write('tracking', EMPTY_TRACKING)
    expect([...data.keys()].sort()).toEqual(['nagare:primaryColor', 'nagare:tracking'])
    expect(gateway.read('primaryColor')).toBe('#112233')
    expect(gateway.read('tracking')).toEqual(EMPTY_TRACKING)
    gateway.remove('primaryColor')
    expect(gateway.read('primaryColor')).toBeNull()
  })

  test('corrupt JSON reads as missing', () => {
    const { data, storage } = fakeStorage()
    data.set('nagare:tracking', '{broken')
    expect(createLocalStorageGateway(storage).read('tracking')).toBeNull()
  })

  test('a storage that throws never breaks the app', () => {
    const boom = () => {
      throw new Error('quota')
    }
    const gateway = createLocalStorageGateway({ getItem: boom, setItem: boom, removeItem: boom })
    expect(gateway.read('tracking')).toBeNull()
    expect(() => gateway.write('tracking', EMPTY_TRACKING)).not.toThrow()
    expect(() => gateway.remove('tracking')).not.toThrow()
  })
})
