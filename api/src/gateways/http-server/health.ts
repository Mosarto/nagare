import { Elysia } from 'elysia'
import { readinessToContract } from '../../adapters/health'
import type { Components } from '../../components'
import { getReadiness } from '../../controllers/health'

export function healthRoutes(components: Components) {
  return new Elysia({ name: 'health', prefix: '/health' })
    .get('/live', () => ({ status: 'ok' }), {
      detail: { tags: ['Health'], summary: 'The process is up (liveness)' },
    })
    .get(
      '/ready',
      ({ set }) => {
        const readiness = getReadiness(components)
        if (!readiness.database) set.status = 503
        return readinessToContract(readiness)
      },
      {
        detail: {
          tags: ['Health'],
          summary: 'Ready for traffic (readiness), with the state of each provider and of the cache',
        },
      },
    )
}
