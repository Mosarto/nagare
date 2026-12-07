import { t } from 'elysia'

export const credentialsBody = () =>
  t.Object({
    email: t.String({ format: 'email', maxLength: 254, examples: ['ana@example.com'] }),
    password: t.String({ minLength: 8, maxLength: 128 }),
  })

export const REFRESH_COOKIE = 'refresh_token'
