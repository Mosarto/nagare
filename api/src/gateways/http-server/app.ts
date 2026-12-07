import { openapi } from '@elysia/openapi'
import { Elysia } from 'elysia'
import type { Components } from '../../components'
import { authRoutes } from './auth'
import { catalogRoutes } from './catalog'
import { edge, type HttpSettings } from './edge'
import { errors } from './errors'
import { healthRoutes } from './health'
import { playerRoutes } from './player'

export function createApp(components: Components, settings: HttpSettings) {
  return new Elysia({
    name: 'nagare-api',
    serve: {
      maxRequestBodySize: 16 * 1024,
      idleTimeout: 120,
    },
  })
    .use(errors(components.logger))
    .use(edge(components, settings))
    .use(
      openapi({
        enabled: settings.docs,
        path: '/docs',
        documentation: {
          info: {
            title: 'Nagare API',
            version: '1.0.0',
            description:
              'Anime API over several providers (origin sites) with one normalized response: catalog, details, ' +
              'episodes and players, with failover between providers, caching, ' +
              'a circuit breaker against blocking, rate limiting and JWT. Errors are application/problem+json (RFC 9457).',
          },
          tags: [
            { name: 'Auth', description: 'Accounts and sessions (JWT and a rotating refresh token)' },
            { name: 'Catalog', description: 'Home, search, catalog and details' },
            { name: 'Player', description: 'Player resolution and the video proxy' },
            { name: 'Health', description: 'Liveness and readiness' },
          ],
          components: {
            securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
          },
        },
      }),
    )
    .use(healthRoutes(components))
    .use(authRoutes(components, settings))
    .use(catalogRoutes(components))
    .use(playerRoutes(components))
}

export type App = ReturnType<typeof createApp>
