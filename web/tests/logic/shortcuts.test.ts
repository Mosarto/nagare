import { describe, expect, test } from 'bun:test'
import { goTarget, type ShortcutEvent, shortcutAction } from '../../src/logic/shortcuts'

const key = (value: string, extra: Partial<ShortcutEvent> = {}): ShortcutEvent => ({
  key: value,
  ctrl: false,
  alt: false,
  meta: false,
  typing: false,
  open: false,
  chords: true,
  ...extra,
})

describe('site shortcuts', () => {
  test('? opens the sheet', () => {
    expect(shortcutAction(key('?'), false)).toEqual({ type: 'open' })
  })
  test('never fires while typing, with a modifier, or with the sheet open', () => {
    expect(shortcutAction(key('?', { typing: true }), false)).toBeNull()
    expect(shortcutAction(key('g', { typing: true }), false)).toBeNull()
    expect(shortcutAction(key('?', { ctrl: true }), false)).toBeNull()
    expect(shortcutAction(key('?', { open: true }), false)).toBeNull()
  })
  test('g arms and the next key goes', () => {
    expect(shortcutAction(key('g'), false)).toEqual({ type: 'arm' })
    expect(shortcutAction(key('a'), true)).toEqual({ type: 'go', to: '/animes' })
    expect(shortcutAction(key('H'), true)).toEqual({ type: 'go', to: '/' })
    expect(shortcutAction(key('x'), true)).toBeNull()
    expect(shortcutAction(key('g', { chords: false }), false)).toBeNull()
    expect(shortcutAction(key('f', { chords: false }), true)).toBeNull()
    expect(shortcutAction(key('a'), false)).toBeNull()
  })
  test('only known targets resolve', () => {
    expect(goTarget('f')).toBe('/filmes')
    expect(goTarget('toString')).toBeNull()
  })
})
