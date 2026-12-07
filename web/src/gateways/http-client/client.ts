import { problemToFailure } from '../../adapters/problem'
import { parseProblem } from '../../contract/in/problem'
import { type Either, err, ok } from '../../models/either'
import { type Failure, FailureKind, failure } from '../../models/failure'

export interface HttpDeps {
  fetch: (input: string, init?: RequestInit) => Promise<Response>
  now: () => number
}

export interface RequestOptions {
  body?: unknown
  accessToken?: string | null
  signal?: AbortSignal
}

export interface HttpClient {
  get<T>(path: string, options?: RequestOptions): Promise<Either<T, Failure>>
  post<T>(path: string, options?: RequestOptions): Promise<Either<T, Failure>>
}

async function readFailure(response: Response, now: number): Promise<Failure> {
  const isProblem = response.headers.get('content-type')?.includes('json') ?? false
  const body: unknown = isProblem ? await response.json().catch(() => null) : null
  return problemToFailure(parseProblem(body), response.status, response.headers.get('retry-after'), now)
}

export function createHttpClient({ fetch: send, now }: HttpDeps): HttpClient {
  async function request<T>(
    method: string,
    path: string,
    options: RequestOptions = {},
  ): Promise<Either<T, Failure>> {
    const headers: Record<string, string> = { accept: 'application/json, application/problem+json' }
    if (options.accessToken) headers.authorization = `Bearer ${options.accessToken}`
    if (options.body !== undefined) headers['content-type'] = 'application/json'
    let response: Response
    try {
      response = await send(path, {
        method,
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: options.signal,
      })
    } catch {
      return err(failure(FailureKind.Offline))
    }
    if (!response.ok) return err(await readFailure(response, now()))
    if (response.status === 204) return ok(null as T)
    try {
      return ok((await response.json()) as T)
    } catch {
      return err(failure(FailureKind.Unknown, { status: response.status }))
    }
  }
  return {
    get: (path, options) => request('GET', path, options),
    post: (path, options) => request('POST', path, options),
  }
}
