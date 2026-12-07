import { MESH_FLOW, nextMeshTime, renderMeshFrame } from '../../controllers/theme'
import type { MeshSpot } from '../../models/theme'

export type MeshWorkerMessage =
  | { type: 'config'; w: number; h: number; spots: MeshSpot[]; still: boolean }
  | { type: 'pause' }
  | { type: 'resume' }

const scope = self as unknown as {
  onmessage: (event: MessageEvent<MeshWorkerMessage>) => void
  postMessage: (message: unknown, transfer: Transferable[]) => void
}

let width = 0
let height = 0
let spots: MeshSpot[] = []
let time: number = MESH_FLOW.startTime
let last = 0
let timer: ReturnType<typeof setTimeout> | undefined
let surface: OffscreenCanvas | null = null

function draw() {
  if (!width || !height) return
  if (!surface || surface.width !== width || surface.height !== height)
    surface = new OffscreenCanvas(width, height)
  const context = surface.getContext('2d')
  if (!context) return
  const image = context.createImageData(width, height)
  renderMeshFrame(image.data, width, height, spots, time)
  context.putImageData(image, 0, 0)
  const bitmap = surface.transferToImageBitmap()
  scope.postMessage({ bitmap }, [bitmap])
}

function step() {
  const now = performance.now()
  time = nextMeshTime(time, now - last)
  last = now
  draw()
  timer = setTimeout(step, 1000 / MESH_FLOW.fps)
}

function stop() {
  if (timer !== undefined) clearTimeout(timer)
  timer = undefined
}

function run() {
  last = performance.now()
  timer = setTimeout(step, 1000 / MESH_FLOW.fps)
}

scope.onmessage = ({ data }) => {
  if (data.type === 'config') {
    width = data.w
    height = data.h
    spots = data.spots
    stop()
    draw()
    if (!data.still) run()
  } else if (data.type === 'pause') stop()
  else if (timer === undefined && width) run()
}
