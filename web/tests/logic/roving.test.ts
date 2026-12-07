import { describe, expect, test } from 'bun:test'
import { rovingTarget } from '../../src/logic/roving'

describe('roving list keys', () => {
  test('arrows step by one and by a row of columns', () => {
    expect(rovingTarget('ArrowDown', 3, 50, 1)).toBe(4)
    expect(rovingTarget('ArrowDown', 3, 50, 3)).toBe(6)
    expect(rovingTarget('ArrowRight', 3, 50, 3)).toBe(4)
    expect(rovingTarget('ArrowUp', 1, 50, 3)).toBe(0)
  })
  test('page keys jump by ten and everything is clamped', () => {
    expect(rovingTarget('PageDown', 45, 50, 1)).toBe(49)
    expect(rovingTarget('PageUp', 25, 50, 1)).toBe(15)
    expect(rovingTarget('Home', 20, 50, 1)).toBe(0)
    expect(rovingTarget('End', 20, 50, 1)).toBe(49)
  })
  test('other keys are ignored', () => {
    expect(rovingTarget('Enter', 0, 5, 1)).toBeNull()
    expect(rovingTarget('a', 0, 5, 1)).toBeNull()
  })
})
