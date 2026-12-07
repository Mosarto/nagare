import { useEffect, useRef, useState } from 'react'
import { Button } from '../../components/ui/button'

interface Props {
  title: string
  description: string
  actionLabel: string
  confirmLabel: string
  disabled?: boolean
  onConfirm: () => void
}

export function ConfirmAction({ title, description, actionLabel, confirmLabel, disabled, onConfirm }: Props) {
  const [asking, setAsking] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const wasAsking = useRef(false)

  useEffect(() => {
    if (asking) cancel.current?.focus()
    else if (wasAsking.current) trigger.current?.focus()
    wasAsking.current = asking
  }, [asking])

  useEffect(() => {
    if (disabled && document.activeElement === document.body) heading.current?.focus()
  }, [disabled])

  return (
    <div className="data-row">
      <div className="data-text">
        <h3 ref={heading} tabIndex={-1}>
          {title}
        </h3>
        <p>{description}</p>
      </div>
      {asking ? (
        <div
          className="actions"
          role="group"
          aria-label={`Confirmar: ${title}`}
          onKeyDown={(event) => event.key === 'Escape' && setAsking(false)}
        >
          <Button
            small
            variant="danger"
            onClick={() => {
              setAsking(false)
              onConfirm()
            }}
          >
            {confirmLabel}
          </Button>
          <Button ref={cancel} small onClick={() => setAsking(false)}>
            Cancelar
          </Button>
        </div>
      ) : (
        <Button ref={trigger} small disabled={disabled} onClick={() => setAsking(true)}>
          {actionLabel}
        </Button>
      )}
    </div>
  )
}
