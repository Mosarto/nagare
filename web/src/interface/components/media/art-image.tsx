import { useCallback, useState } from 'react'
import { Icon } from '../ui/icon'

interface ArtImageProps {
  src: string | null | undefined
  width: number
  height: number
  eager?: boolean
}

export function ArtImage({ src, width, height, eager = false }: ArtImageProps) {
  const [failed, setFailed] = useState<string | null>(null)
  const [loaded, setLoaded] = useState<string | null>(null)
  const ref = useCallback(
    (node: HTMLImageElement | null) => {
      if (node?.complete && node.naturalWidth > 0 && src) setLoaded(src)
    },
    [src],
  )
  if (!src || failed === src)
    return (
      <span className="fallback" aria-hidden="true">
        <Icon name="film" />
      </span>
    )
  return (
    <img
      ref={ref}
      className={loaded === src ? 'loaded' : undefined}
      src={src}
      alt=""
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      width={width}
      height={height}
      onLoad={() => setLoaded(src)}
      onError={() => setFailed(src)}
    />
  )
}
