import { Link, type LinkProps } from '@tanstack/react-router'
import type { ComponentProps, ReactNode } from 'react'
import { MeshLayer } from '../../mesh/layer'

export type ButtonVariant = 'mesh' | 'ghost' | 'light' | 'danger'

const classOf = (variant: ButtonVariant, small: boolean, lit: boolean, extra?: string) =>
  `btn btn-${variant}${small ? ' btn-sm' : ''}${variant === 'mesh' || lit ? ' mesh-host' : ''}${extra ? ` ${extra}` : ''}`

interface Common {
  variant?: ButtonVariant
  small?: boolean
  quiet?: boolean
  children: ReactNode
}

export function Button({
  variant = 'ghost',
  small = false,
  quiet = false,
  children,
  type = 'button',
  className,
  ...rest
}: Common & ComponentProps<'button'>) {
  const lit =
    variant === 'ghost' && !quiet && (rest['aria-pressed'] === true || rest['aria-pressed'] === 'true')
  return (
    <button type={type} {...rest} className={classOf(variant, small, lit, className)}>
      {(variant === 'mesh' || lit) && <MeshLayer radius="0.75rem" />}
      {children}
    </button>
  )
}

export function ButtonLink({
  variant = 'ghost',
  small = false,
  children,
  className,
  ...link
}: Common & LinkProps & { className?: string }) {
  return (
    <Link {...link} className={classOf(variant, small, false, className)}>
      {variant === 'mesh' && <MeshLayer radius="0.75rem" />}
      {children}
    </Link>
  )
}
