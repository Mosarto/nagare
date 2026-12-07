import type { Components } from '../components'
import { normalizeHex, primaryOrDefault } from '../logic/color'
import { advanceTime, FLOW, frameSize, paintMesh } from '../logic/mesh/flow'
import { accentOf, meshFallback, meshGlow, meshInk, meshPalette, ringColor } from '../logic/mesh/palette'
import type { Either } from '../models/either'
import { err, ok } from '../models/either'
import { type Failure, FailureKind, failure } from '../models/failure'
import { DEFAULT_PRIMARY, type MeshSpot, type MeshTheme } from '../models/theme'

export const getPrimaryColor = (components: Pick<Components, 'storage'>): string =>
  primaryOrDefault(components.storage.read('primaryColor'))

export function buildMeshTheme(primary: string): MeshTheme {
  const spots = meshPalette(primary)
  const accent = accentOf(primary)
  return {
    primary,
    spots,
    fallback: meshFallback(spots),
    glow: meshGlow(spots),
    ink: meshInk(primary),
    ring: ringColor(primary),
    accent: accent.text,
    accentSoft: accent.soft,
    accentLine: accent.line,
    accentInk: accent.ink,
  }
}

export const getMeshTheme = (components: Pick<Components, 'storage'>): MeshTheme =>
  buildMeshTheme(getPrimaryColor(components))

export function setPrimaryColor(
  input: string,
  components: Pick<Components, 'storage'>,
): Either<MeshTheme, Failure> {
  const hex = normalizeHex(input)
  if (!hex) return err(failure(FailureKind.Invalid))
  components.storage.write('primaryColor', hex)
  return ok(buildMeshTheme(hex))
}

export function resetPrimaryColor(components: Pick<Components, 'storage'>): MeshTheme {
  components.storage.remove('primaryColor')
  return buildMeshTheme(DEFAULT_PRIMARY)
}

export const parsePrimaryColor = (input: string): string | null => normalizeHex(input)

export const getMeshPaused = (components: Pick<Components, 'storage'>): boolean =>
  components.storage.read('meshPaused') === true

export function setMeshPaused(paused: boolean, components: Pick<Components, 'storage'>): void {
  if (paused) components.storage.write('meshPaused', true)
  else components.storage.remove('meshPaused')
}

export const MESH_FLOW = FLOW
export const nextMeshTime = advanceTime
export const meshFrameSize = frameSize

export function renderMeshFrame(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  spots: readonly MeshSpot[],
  time: number,
): void {
  paintMesh(data, w, h, spots, time)
}
