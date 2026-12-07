import { Elysia } from 'elysia'
import type { ProblemContract } from '../../contract/out/problem'
import type { Logger } from '../../models/logger'
import { requestMeta } from './edge'
import { Problem } from './problem'

const TITLES: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  404: 'Not Found',
  409: 'Conflict',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
}

export function errors(logger: Logger) {
  return new Elysia({ name: 'errors' }).onError({ as: 'global' }, ({ code, error, request, set }) => {
    const requestId = requestMeta.get(request)?.id
    let status: number
    let type: string
    let detail: string | undefined
    let extra: Pick<ProblemContract, 'errors'> = {}

    if (error instanceof Problem) {
      status = error.status
      type = error.code
      detail = error.message
      if (error.retryAfterSec) set.headers['retry-after'] = String(error.retryAfterSec)
      if (error.reason)
        logger({ level: 'warn', msg: 'provider failure', id: requestId, status, reason: error.reason })
    } else if (code === 'VALIDATION') {
      status = 400
      type = 'validation'
      detail = 'request does not match the schema'
      extra = { errors: error.all.map((e) => ('path' in e ? { path: e.path, message: e.message } : e)) }
    } else if (code === 'NOT_FOUND') {
      status = 404
      type = 'route_not_found'
    } else if (code === 'PARSE') {
      status = 400
      type = 'parse'
      detail = 'malformed request body'
    } else {
      status = 500
      type = 'internal'
      logger({
        level: 'error',
        msg: 'unhandled error',
        id: requestId,
        error: String(error),
        stack: (error as Error).stack,
      })
    }

    const problem: ProblemContract = {
      type: `https://httpstatuses.io/${status}#${type}`,
      title: TITLES[status] ?? 'Error',
      status,
      ...(detail ? { detail } : {}),
      instance: new URL(request.url).pathname,
      ...(requestId ? { requestId } : {}),
      ...extra,
    }
    return new Response(JSON.stringify(problem), {
      status,
      headers: { ...(set.headers as Record<string, string>), 'content-type': 'application/problem+json' },
    })
  })
}
