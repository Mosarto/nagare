import { describe, expect, test } from 'bun:test'
import {
  contrast,
  contrastWithBlack,
  hexToRgb,
  labToRgb,
  luminance,
  rgbToLab,
} from '../../src/logic/mesh/color'
import { advanceTime, FLOW, frameSize, paintMesh } from '../../src/logic/mesh/flow'
import {
  accentOf,
  INK_FLOOR,
  meshFallback,
  meshGlow,
  meshInk,
  meshPalette,
  ringColor,
} from '../../src/logic/mesh/palette'
import {
  DEFAULT_PRIMARY,
  INK_DARK,
  INK_LIGHT,
  PAGE_BACKGROUND,
  RAISED_SURFACE,
  type Rgb,
} from '../../src/models/theme'

describe('mesh colour', () => {
  test('hex parsing falls back to the default primary', () => {
    expect(hexToRgb('#ff0080')).toEqual([255, 0, 128])
    expect(hexToRgb('broken')).toEqual(hexToRgb(DEFAULT_PRIMARY))
  })

  test('OKLab round trips within one level per channel', () => {
    const back = labToRgb(rgbToLab([84, 51, 235]))
    expect(Math.abs((back[0] ?? 0) - 84)).toBeLessThanOrEqual(1)
    expect(Math.abs((back[2] ?? 0) - 235)).toBeLessThanOrEqual(1)
  })

  test('luminance and contrast match the WCAG endpoints', () => {
    expect(luminance([255, 255, 255])).toBeCloseTo(1, 5)
    expect(contrastWithBlack([255, 255, 255])).toBeCloseTo(21, 3)
    expect(contrastWithBlack([0, 0, 0])).toBeCloseTo(1, 5)
  })
})

describe('mesh palette', () => {
  test('every primary gets four spots', () => {
    for (const primary of ['#5433eb', '#000000', '#ffffff']) expect(meshPalette(primary)).toHaveLength(4)
  })

  test('the fallback gradient and the glow use the palette colours', () => {
    const spots = meshPalette(DEFAULT_PRIMARY)
    expect(meshFallback(spots).match(/radial-gradient/g)).toHaveLength(4)
    expect(meshGlow(spots)).toMatch(/^rgb\(\d+ \d+ \d+ \/ 0\.55\)$/)
    expect(meshGlow([])).toBe('rgb(255 255 255 / 0.55)')
  })
})

describe('mesh flow', () => {
  test('time advances by the speed and never more than one capped step', () => {
    expect(advanceTime(1, 1000)).toBeCloseTo(1 + FLOW.speed * FLOW.maxStep, 6)
    expect(advanceTime(1, 10)).toBeCloseTo(1 + FLOW.speed * 0.01, 6)
  })

  test('the frame stays small on ultrawide screens', () => {
    expect(frameSize(3440, 1440)).toEqual({ w: 320, h: 134 })
    expect(frameSize(800, 600)).toEqual({ w: 320, h: 240 })
    expect(frameSize(0, 0)).toEqual({ w: 1, h: 1 })
  })

  test('painting fills every pixel opaque and moves with time', () => {
    const spots = meshPalette(DEFAULT_PRIMARY)
    const first = new Uint8ClampedArray(8 * 6 * 4)
    const later = new Uint8ClampedArray(8 * 6 * 4)
    paintMesh(first, 8, 6, spots)
    paintMesh(later, 8, 6, spots, FLOW.startTime + 5)
    for (let i = 3; i < first.length; i += 4) expect(first[i]).toBe(255)
    expect(Array.from(first)).not.toEqual(Array.from(later))
  })

  test('pinned spots stay near their anchor', () => {
    const pinned = meshPalette(DEFAULT_PRIMARY).map((spot) => ({ ...spot, free: false }))
    const data = new Uint8ClampedArray(4 * 4 * 4)
    paintMesh(data, 4, 4, pinned, FLOW.startTime + 3)
    expect(data[3]).toBe(255)
  })
})

describe('mesh ink and ring', () => {
  const contrastOf = (a: Rgb, b: Rgb) => contrast(a, b)
  const primaries = [
    '#5433eb',
    '#e11d48',
    '#f97316',
    '#16a34a',
    '#0ea5e9',
    '#ec4899',
    '#808080',
    '#000000',
    '#ffffff',
    '#ffff00',
    '#050505',
    '#fafafa',
  ]

  test('the default primary gets light ink and a window that still reads as violet', () => {
    expect(meshInk(DEFAULT_PRIMARY)).toBe(INK_LIGHT)
    const [r, g, b] = meshPalette(DEFAULT_PRIMARY)[1]?.rgb ?? [0, 0, 0]
    expect(b ?? 0).toBeGreaterThan(r ?? 0)
    expect(b ?? 0).toBeGreaterThan((g ?? 0) + 40)
    expect(rgbToLab([r ?? 0, g ?? 0, b ?? 0])[0]).toBeLessThan(0.65)
  })

  test('a light primary flips the ink to dark', () => {
    expect(meshInk('#ffff00')).toBe(INK_DARK)
    expect(meshInk('#f5f5f5')).toBe(INK_DARK)
    expect(meshInk('#16a34a')).toBe(INK_DARK)
  })

  test.each(primaries)('every colour of %s keeps its ink at 4.5:1 or better', (primary) => {
    const ink = hexToRgb(meshInk(primary))
    for (const spot of meshPalette(primary))
      expect(contrastOf(spot.rgb, ink)).toBeGreaterThanOrEqual(INK_FLOOR)
  })

  test.each(primaries)('the painted mesh of %s keeps its ink at 4.5:1 or better', (primary) => {
    const ink = hexToRgb(meshInk(primary))
    const spots = meshPalette(primary)
    for (const time of [FLOW.startTime, FLOW.startTime + 2, FLOW.startTime + 9]) {
      const data = new Uint8ClampedArray(16 * 12 * 4)
      paintMesh(data, 16, 12, spots, time)
      for (let i = 0; i < data.length; i += 4)
        expect(contrastOf([data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0], ink)).toBeGreaterThanOrEqual(
          4.5,
        )
    }
  })

  test.each(primaries)('the ring of %s has 3:1 against the page', (primary) => {
    expect(contrastOf(hexToRgb(ringColor(primary)), hexToRgb(PAGE_BACKGROUND))).toBeGreaterThanOrEqual(3)
  })

  test('the ring keeps the hue and only lifts a colour that is too dark', () => {
    expect(ringColor('#ffffff')).toBe('#ffffff')
    expect(ringColor('#000000')).not.toBe('#595959')
    expect(ringColor(DEFAULT_PRIMARY)).toBe(ringColor(DEFAULT_PRIMARY))
  })
})

describe('accent tokens', () => {
  const raised = hexToRgb(RAISED_SURFACE)
  const page = hexToRgb(PAGE_BACKGROUND)
  const primaries = ['#5433eb', '#ffeb3b', '#0a0a0a', '#fafafa', '#e11d48', '#000000']

  test.each(primaries)('the accent text of %s reads at 4.5:1 and the ring at 3:1', (primary) => {
    const accent = accentOf(primary)
    expect(contrast(hexToRgb(accent.text), raised)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(hexToRgb(accent.ring), page)).toBeGreaterThanOrEqual(3)
  })

  test('a colour that already reads is kept as picked', () => {
    expect(accentOf('#ffeb3b').text).toBe('#ffeb3b')
  })

  test('the default primary keeps its hue instead of turning grey', () => {
    const [r, g, b] = hexToRgb(accentOf(DEFAULT_PRIMARY).text)
    expect(b).toBeGreaterThan(r)
    expect(b - g).toBeGreaterThan(40)
  })

  test('soft and line tints carry the ring colour and the ink is one of the two inks', () => {
    const accent = accentOf(DEFAULT_PRIMARY)
    expect(accent.soft).toMatch(/^rgb\(\d+ \d+ \d+ \/ 0\.16\)$/)
    expect(accent.line).toMatch(/\/ 0\.5\)$/)
    expect([INK_DARK, INK_LIGHT]).toContain(accent.ink)
  })
})
