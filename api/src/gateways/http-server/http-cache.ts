const rendered = new WeakMap<object, { body: string; etag: string }>()

function matches(header: string | null, etag: string): boolean {
  if (!header) return false
  const bare = etag.slice(2)
  return header.split(',').some((tag) => {
    const value = tag.trim()
    return value === '*' || value === etag || value === bare
  })
}

const MAX_AGE_SEC = 60

export function cachedJson(
  { request, set }: { request: Request; set: { headers: unknown } },
  model: object,
  encode: () => unknown,
): Response {
  let hit = rendered.get(model)
  if (!hit) {
    const body = JSON.stringify(encode())
    hit = { body, etag: `W/"${Bun.hash(body).toString(36)}"` }
    rendered.set(model, hit)
  }
  const headers = {
    ...(set.headers as Record<string, string>),
    etag: hit.etag,
    'cache-control': `private, max-age=${MAX_AGE_SEC}, stale-while-revalidate=${MAX_AGE_SEC * 5}`,
  }
  if (matches(request.headers.get('if-none-match'), hit.etag))
    return new Response(null, { status: 304, headers })
  return new Response(hit.body, {
    status: 200,
    headers: { ...headers, 'content-type': 'application/json; charset=utf-8' },
  })
}
