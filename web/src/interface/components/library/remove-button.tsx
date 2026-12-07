import { Icon } from '../ui/icon'

export function RemoveButton({
  label,
  onRemove,
}: {
  label: string
  onRemove: (button: HTMLElement) => void
}) {
  return (
    <button
      type="button"
      className="lib-x"
      aria-label={label}
      title={label}
      onClick={(event) => onRemove(event.currentTarget)}
    >
      <Icon name="close" />
    </button>
  )
}
