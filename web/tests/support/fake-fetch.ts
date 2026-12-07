export interface Recorded {
  url: string
  method: string
  headers: Record<string, string>
  body: string | undefined
}

type Reply = Response | Error | ((request: Recorded) => Response | Promise<Response>)

export function json(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    ...init,
    headers: { 'content-type': 'application/json', ...(init.headers as Record<string, string>) },
  })
}

export function problem(
  status: number,
  init: { detail?: string; retryAfter?: string; requestId?: string } = {},
): Response {
  return new Response(
    JSON.stringify({
      type: 'about:blank',
      title: 'x',
      status,
      detail: init.detail,
      instance: '/x',
      requestId: init.requestId,
    }),
    {
      status,
      headers: {
        'content-type': 'application/problem+json',
        ...(init.retryAfter ? { 'retry-after': init.retryAfter } : {}),
      },
    },
  )
}

export function fakeFetch(replies: Reply[] | ((request: Recorded) => Reply)) {
  const calls: Recorded[] = []
  const send = async (url: string, init: RequestInit = {}): Promise<Response> => {
    const request: Recorded = {
      url,
      method: init.method ?? 'GET',
      headers: (init.headers as Record<string, string>) ?? {},
      body: init.body as string | undefined,
    }
    calls.push(request)
    const reply = Array.isArray(replies)
      ? (replies[calls.length - 1] ?? replies[replies.length - 1])
      : replies(request)
    if (reply instanceof Error) throw reply
    if (typeof reply === 'function') return reply(request)
    return (reply as Response).clone()
  }
  return { send, calls }
}
