import { describe, expect, test } from 'bun:test'
import { SearchStatus } from '../../src/logic/search-state'
import {
  moveActive,
  type PanelInput,
  PanelKind,
  panelKind,
  pushRecent,
  readRecent,
  splitMatch,
} from '../../src/logic/search-suggest'

const base: PanelInput = { open: true, status: SearchStatus.Ready, phase: 'success', count: 3, recent: 0 }

describe('panelKind', () => {
  test('closed panel stays closed', () => {
    expect(panelKind({ ...base, open: false })).toBe(PanelKind.Closed)
  })
  test('empty field shows recents only when there are some', () => {
    expect(panelKind({ ...base, status: SearchStatus.Empty, recent: 2 })).toBe(PanelKind.Recent)
    expect(panelKind({ ...base, status: SearchStatus.Empty, recent: 0 })).toBe(PanelKind.Closed)
  })
  test('one letter asks for more', () => {
    expect(panelKind({ ...base, status: SearchStatus.Short })).toBe(PanelKind.Hint)
  })
  test('ready follows the request phase', () => {
    expect(panelKind({ ...base, phase: 'pending' })).toBe(PanelKind.Loading)
    expect(panelKind({ ...base, phase: 'error' })).toBe(PanelKind.Problem)
    expect(panelKind({ ...base, count: 0 })).toBe(PanelKind.Empty)
    expect(panelKind(base)).toBe(PanelKind.Items)
  })
})

describe('splitMatch', () => {
  test('splits around the first match, ignoring case and accents', () => {
    expect(splitMatch('Kitewind Returns', 'KIT')).toEqual([
      { text: 'Kit', match: true },
      { text: 'ewind Returns', match: false },
    ])
    expect(splitMatch('Fantasía Mágica', 'magica')).toEqual([
      { text: 'Fantasía ', match: false },
      { text: 'Mágica', match: true },
    ])
  })
  test('no match returns the whole text', () => {
    expect(splitMatch('Cinderwake', 'xyz')).toEqual([{ text: 'Cinderwake', match: false }])
    expect(splitMatch('Cinderwake', '  ')).toEqual([{ text: 'Cinderwake', match: false }])
  })
})

describe('moveActive', () => {
  test('wraps in both directions', () => {
    expect(moveActive(-1, 3, 'down')).toBe(0)
    expect(moveActive(2, 3, 'down')).toBe(0)
    expect(moveActive(-1, 3, 'up')).toBe(2)
    expect(moveActive(0, 3, 'up')).toBe(2)
    expect(moveActive(2, 3, 'up')).toBe(1)
  })
  test('no options means no active one', () => {
    expect(moveActive(0, 0, 'down')).toBe(-1)
  })
})

describe('recent searches', () => {
  test('puts the newest first, drops duplicates and keeps five', () => {
    let list: string[] = []
    for (const q of ['one', 'two', 'three', 'four', 'five', 'six']) list = pushRecent(list, q)
    expect(list).toEqual(['six', 'five', 'four', 'three', 'two'])
    expect(pushRecent(list, '  FOUR ')).toEqual(['FOUR', 'six', 'five', 'three', 'two'])
  })
  test('ignores text that cannot be searched', () => {
    expect(pushRecent(['kitewind'], 'a')).toEqual(['kitewind'])
  })
  test('reads only valid strings from the device', () => {
    expect(readRecent(['kitewind', 3, 'x', null, ' cinderwake  '])).toEqual(['kitewind', 'cinderwake'])
    expect(readRecent('kitewind')).toEqual([])
  })
})
