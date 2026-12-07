import { useSurprise } from '../../hooks/surprise'
import { Button, type ButtonVariant } from '../ui/button'
import { Icon } from '../ui/icon'

export function SurpriseButton({
  variant = 'mesh',
  small = false,
}: {
  variant?: ButtonVariant
  small?: boolean
}) {
  const { run, busy } = useSurprise()
  return (
    <Button variant={variant} small={small} aria-busy={busy} aria-disabled={busy} onClick={() => void run()}>
      <Icon name="shuffle" />
      {busy ? 'Sorteando…' : 'Surpreenda-me'}
    </Button>
  )
}
