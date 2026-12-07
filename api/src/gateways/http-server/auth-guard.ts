import { Elysia } from 'elysia'
import type { Components } from '../../components'
import type { BucketPolicy } from '../rate-limit/token-bucket'
import { verifyAccessToken } from '../token/jwt'
import { rateHeaders, tooManyRequests } from './edge'
import { Problem } from './problem'

export function authGuard(
  { tokens, limiter }: Pick<Components, 'tokens' | 'limiter'>,
  perUser: BucketPolicy,
) {
  return new Elysia({ name: 'auth-guard' }).macro({
    auth: {
      async resolve({ headers, set }) {
        const [scheme, token] = (headers.authorization ?? '').split(' ')
        if (scheme?.toLowerCase() !== 'bearer' || !token) {
          set.headers['www-authenticate'] = 'Bearer'
          throw new Problem(401, 'unauthorized', 'missing bearer token')
        }
        const userId = await verifyAccessToken(token, tokens)
        if (!userId) {
          set.headers['www-authenticate'] = 'Bearer error="invalid_token"'
          throw new Problem(401, 'unauthorized', 'invalid or expired token')
        }
        const decision = limiter.take(`user:${userId}`, perUser)
        if (!decision.allowed) {
          Object.assign(set.headers, rateHeaders(decision))
          throw tooManyRequests(decision)
        }
        return { userId }
      },
    },
  })
}
