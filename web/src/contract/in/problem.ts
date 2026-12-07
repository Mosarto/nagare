import type { ProblemContract } from '@api/problem'

export type { ProblemContract }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export function parseProblem(value: unknown): ProblemContract | null {
  if (!isRecord(value) || typeof value.status !== 'number') return null
  return {
    type: typeof value.type === 'string' ? value.type : 'about:blank',
    title: typeof value.title === 'string' ? value.title : '',
    status: value.status,
    detail: typeof value.detail === 'string' ? value.detail : undefined,
    instance: typeof value.instance === 'string' ? value.instance : '',
    requestId: typeof value.requestId === 'string' ? value.requestId : undefined,
    errors: value.errors,
  }
}
