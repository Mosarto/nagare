const ACCOUNT_PATHS = ['/entrar', '/criar-conta']

let origin: string | null = null

export function rememberOrigin(href: string): void {
  const path = href.split(/[?#]/)[0] ?? ''
  if (!ACCOUNT_PATHS.includes(path)) origin = href
}

export const originOrHome = (): string => origin ?? '/'
