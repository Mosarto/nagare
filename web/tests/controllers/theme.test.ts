import { describe, expect, test } from 'bun:test'
import {
  buildMeshTheme,
  getMeshPaused,
  getMeshTheme,
  getPrimaryColor,
  MESH_FLOW,
  meshFrameSize,
  nextMeshTime,
  parsePrimaryColor,
  renderMeshFrame,
  resetPrimaryColor,
  setMeshPaused,
  setPrimaryColor,
} from '../../src/controllers/theme'
import { FailureKind } from '../../src/models/failure'
import { DEFAULT_PRIMARY } from '../../src/models/theme'
import { memoryStorage } from '../support/fakes'

describe('theme controllers', () => {
  test('the default primary is used until one is stored', () => {
    expect(getPrimaryColor({ storage: memoryStorage() })).toBe(DEFAULT_PRIMARY)
    expect(getMeshTheme({ storage: memoryStorage() }).primary).toBe(DEFAULT_PRIMARY)
  })

  test('a valid colour is normalized, stored and returned with its palette', () => {
    const storage = memoryStorage()
    const result = setPrimaryColor('#E11D48', { storage })
    expect(result).toMatchObject({ ok: true, value: { primary: '#e11d48' } })
    expect(storage.read('primaryColor')).toBe('#e11d48')
    expect(getPrimaryColor({ storage })).toBe('#e11d48')
  })

  test('an invalid colour is refused and nothing is stored', () => {
    const storage = memoryStorage()
    expect(setPrimaryColor('blue', { storage })).toMatchObject({
      ok: false,
      error: { kind: FailureKind.Invalid },
    })
    expect(storage.read('primaryColor')).toBeNull()
  })

  test('a theme carries four spots, a fallback gradient and a glow', () => {
    const theme = buildMeshTheme(DEFAULT_PRIMARY)
    expect(theme.spots).toHaveLength(4)
    expect(theme.fallback).toContain('radial-gradient')
    expect(theme.glow).toContain('/ 0.55')
  })

  test('the frame helpers expose the flow to the worker', () => {
    const data = new Uint8ClampedArray(2 * 2 * 4)
    renderMeshFrame(data, 2, 2, buildMeshTheme(DEFAULT_PRIMARY).spots, MESH_FLOW.startTime)
    expect(data[3]).toBe(255)
    expect(nextMeshTime(1, 0)).toBe(1)
    expect(meshFrameSize(1000, 500).w).toBe(320)
  })
})

describe('theme preferences', () => {
  test('a theme carries the ink and ring that match its colour', () => {
    expect(buildMeshTheme(DEFAULT_PRIMARY).ink).toBe('#fafafa')
    expect(buildMeshTheme('#ffff00').ink).toBe('#02172a')
    expect(buildMeshTheme('#000000').ring).toMatch(/^#[0-9a-f]{6}$/)
  })

  test('resetting removes the stored colour and returns the default theme', () => {
    const storage = memoryStorage({ primaryColor: '#e11d48' })
    expect(resetPrimaryColor({ storage }).primary).toBe(DEFAULT_PRIMARY)
    expect(storage.read('primaryColor')).toBeNull()
  })

  test('the pause preference is stored only while it is on', () => {
    const storage = memoryStorage()
    expect(getMeshPaused({ storage })).toBe(false)
    setMeshPaused(true, { storage })
    expect(getMeshPaused({ storage })).toBe(true)
    setMeshPaused(false, { storage })
    expect(storage.read('meshPaused')).toBeNull()
  })

  test('hex input is normalized or refused', () => {
    expect(parsePrimaryColor(' #ABC ')).toBe('#aabbcc')
    expect(parsePrimaryColor('#12345')).toBeNull()
  })
})
