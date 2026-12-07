import { describe, expect, test } from 'bun:test'
import { createSignOutSignal } from '../../../src/gateways/storage/sign-out-signal'

function bus() {
  const channels: FakeChannel[] = []
  class FakeChannel {
    listeners = new Set<(event: MessageEvent) => void>()
    constructor() {
      channels.push(this)
    }
    postMessage(message: unknown) {
      for (const other of channels)
        if (other !== this)
          for (const listener of other.listeners) listener({ data: message } as MessageEvent)
    }
    addEventListener(_type: 'message', listener: (event: MessageEvent) => void) {
      this.listeners.add(listener)
    }
    removeEventListener(_type: 'message', listener: (event: MessageEvent) => void) {
      this.listeners.delete(listener)
    }
  }
  return () => new FakeChannel()
}

describe('sign-out signal', () => {
  test('one tab announcing reaches the others and not itself', () => {
    const open = bus()
    const a = createSignOutSignal(open)
    const b = createSignOutSignal(open)
    let heardByA = 0
    let heardByB = 0
    a.listen(() => void heardByA++)
    const stop = b.listen(() => void heardByB++)
    a.announce()
    expect([heardByA, heardByB]).toEqual([0, 1])
    stop()
    a.announce()
    expect(heardByB).toBe(1)
  })

  test('other messages are ignored and a missing channel is harmless', () => {
    const open = bus()
    const raw = open()
    let heard = 0
    createSignOutSignal(() => raw).listen(() => void heard++)
    open().postMessage('something-else')
    raw.listeners.forEach((listener) => {
      listener({ data: 'something-else' } as MessageEvent)
    })
    expect(heard).toBe(0)
    const none = createSignOutSignal(() => null)
    expect(() => none.announce()).not.toThrow()
    expect(none.listen(() => undefined)()).toBeUndefined()
  })
})
