import { MeshLayer } from './layer'

export function MeshMark({ className = '' }: { className?: string }) {
  return (
    <span aria-hidden className={`mesh-host mesh-mark ${className}`.trim()}>
      <MeshLayer radius="0" />
    </span>
  )
}
