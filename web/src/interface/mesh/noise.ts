let cached: string | null = null

export function noiseUrl(): string {
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const context = canvas.getContext('2d')
  if (!context) return ''
  const image = context.createImageData(256, 256)
  for (let i = 0; i < image.data.length; i += 4) {
    const grey = Math.round(((Math.random() + Math.random()) / 2) * 255)
    image.data[i] = image.data[i + 1] = image.data[i + 2] = grey
    image.data[i + 3] = 255
  }
  context.putImageData(image, 0, 0)
  cached = canvas.toDataURL()
  return cached
}
