import { t } from 'elysia'

export const contentId = () =>
  t.String({ pattern: '^[a-z0-9]+:[A-Za-z0-9_-]{1,200}$', examples: ['demo:lanternfish-harbor'] })

export const contentParams = () => t.Object({ id: contentId() })

export const pageQuery = () =>
  t.Object({ page: t.Optional(t.Numeric({ minimum: 1, maximum: 1000, multipleOf: 1 })) })

export const catalogParams = () => t.Object({ kind: t.String({ pattern: '^(animes|movies)$' }) })

export const categoryParams = () =>
  t.Object({ slug: t.String({ pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$', maxLength: 100, examples: ['acao'] }) })

export const searchQuery = () => t.Object({ q: t.String({ minLength: 2, maxLength: 100 }) })

export const streamQuery = () => t.Object({ t: t.String({ minLength: 20, maxLength: 2048 }) })
