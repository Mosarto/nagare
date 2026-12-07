# Writing a provider

A provider is the adapter between one source of content and the API. The API never talks to a source
directly: it asks a provider, and every provider answers in the same normalized model. The client and the
rest of the API do not change when a provider is added.

The repository ships one provider, `demo`. It serves a small built-in catalog with no network access and
it is written to be read: every section below points at the demo files. Copy its shape.

> **Only write a provider for content you have the right to use.** A provider is yours: the operator who
> runs it answers for what it serves. This repository ships no provider for any third-party site and does
> not accept one in a pull request.

## The interface

A provider implements `ContentProvider` (`api/src/models/provider.ts`):

```ts
export interface ContentProvider {
  home(): Promise<ProviderOutcome<Home>>
  search(query: string): Promise<ProviderOutcome<SearchHit[]>>
  catalog(kind: CatalogKind, page: number): Promise<ProviderOutcome<Page<Card>>>
  category(category: string, page: number): Promise<ProviderOutcome<Page<Card>>>
  title(key: string): Promise<ProviderOutcome<Title>>
  video(key: string): Promise<ProviderOutcome<VideoSource>>
  health(): ProviderHealth
}
```

| Method | Called for | Notes |
|---|---|---|
| `home` | `GET /v1/home` | Slides and named sections of cards |
| `search` | `GET /v1/search?q=` | The query is already trimmed, lower-cased and between 2 and 100 characters |
| `catalog` | `GET /v1/catalog/{animes\|movies}?page=` | `CatalogKind.Anime` is the series catalog, `CatalogKind.Movie` the films; `page` is an integer from 1 to 1000 |
| `category` | `GET /v1/categories/{slug}?page=` | `category` is a lower-case slug (`^[a-z0-9]+(-[a-z0-9]+)*$`), nothing else is checked |
| `title` | `GET /v1/titles/{id}` | A series, a movie or an episode, see "What a title is" |
| `video` | `GET /v1/players/{id}` and `GET /v1/stream/{id}` | Resolves a player key to a `VideoSource` |
| `health` | `GET /health/ready` | Synchronous; return `bouncer.health()` |

Every method except `health` returns a `ProviderOutcome<T>`: `ok(value)` or `err(failure)` (from
`models/either.ts`). A provider never returns HTTP concepts, never throws for an expected situation and
never knows about other providers.

### What a title is

`Title` has `seasons` and `players`. The web decides what it is looking at from them:

| Kind | `seasons` | `players` | Example in `demo` |
|---|---|---|---|
| Series | one or more, each with episodes whose `ref` is the key of the episode title | empty | `demo:lanternfish-harbor` |
| Episode | empty | at least one | `demo:lanternfish-harbor-s1e2` |
| Movie | empty | at least one | `demo:night-bus-to-nowhere` |

An episode title should carry its series name in `subtitle` (the demo also writes `Series: Episode name` in
`title`). The web uses it to find the series again from an episode link (`controllers/series-resolver.ts`):
it searches that name and checks that the series contains the episode.

Other fields the web reads: `Card.tags` (a quality such as `HD`, a score such as `8.4`), `SearchHit.kind`
(`Series` or `Movie`, so the web can keep movies out of series matching), section titles (`Movies` is
recognized as a film section) and `Title.genres` (display names).

## Text the web normalizes

The web reads a few conventions from plain text (`web/src/models/text.ts`). A provider that wants them
writes its text that way:

- **Audio.** A `(Dublado)` or `(Legendado)` mark in a card, search or title name is removed from the name
  and shown as a DUB or LEG chip.
- **Rankings.** A section title that starts with `Top N` (`Top 10 séries populares`), or carries it after a
  dash (`Em alta - Top 5 últimos 3 dias`), becomes a numbered row of N items.
- **Episodes.** An episode title such as `Series | Temporada 2 - Episódio 9` is parsed into series, season
  and number, which the web uses for the player heading and to find the series again.
- **Formats.** A section titled `Movies`, `Films` or `Filmes` is a movie section; `SearchHit.kind` is read
  the same way.

Text that does not follow these shapes is shown as it is.

## The three files

```text
api/src/contract/in/<name>.ts            the shape of the source, with tolerant parsers
api/src/adapters/<name>.ts               pure translation from that shape to models/content.ts
api/src/gateways/http-client/<name>.ts   I/O behind a Bouncer; implements ContentProvider
```

The layering is enforced by `api/tests/architecture.test.ts`. A provider adds no new layer.

### 1. `contract/in/<name>.ts`

Describes what the source sends and parses it. Every dependency on the source's layout lives here, and
nowhere else: when the source changes, this is the only file that changes.

- Types are named `<Name>...Contract` and mirror the source, not the model.
- Parsers are **tolerant**. They take a `string` (HTML or JSON), keep what they understand, drop what they
  do not, and return `null` when the whole body is not what was expected. They never throw.
- Anything that will be put into a URL, a path or markup later is validated here. The demo accepts only a
  single letter as the cover initial (`/^\p{L}/u`), so an origin cannot smuggle markup into the generated
  cover.

From `demo`:

```ts
export function parseDemoPlayer(body: string): DemoPlayerContract | null {
  const embed = text(read(body)?.embed)
  return embed ? { embed } : null
}
```

For an HTML source, add `node-html-parser` to `api/package.json` and use it the same way: select, read, trim, return
`null` or `[]` for what is missing.

### 2. `adapters/<name>.ts`

Pure functions named `<name>XContractToY`. No I/O, no `async`, no `Date`, no `fetch`. This is where the
source's vocabulary ends: after the adapter, the rest of the API sees `Card`, `Title`, `VideoSource`.

- Build every `ContentRef` here with your provider name: `{ provider: Provider.Demo, key }`.
- Validate the format of the keys you will send back to the source and export the check (`isDemoSlug`).
  A key that does not look like one of the source's keys must never become an id, because the API would
  refuse its own id later.
- Decide about hostile addresses here when they are pure string checks (`demoPlayerContractToVideo`).
- Map the catalog kinds to the source's paths (`catalogKindToDemoPath`).

### 3. `gateways/http-client/<name>.ts`

A factory that returns a `ContentProvider`:

```ts
export function createDemoProvider(config: DemoConfig, clock: Clock, origin: DemoOrigin = builtInOrigin): ContentProvider
```

For a real source the third parameter is `fetchImpl: typeof fetch = fetch`, so tests can replace the network.
The gateway does four things:

1. Creates its own `Bouncer` from `config.bouncer` and runs **every** request through `bouncer.run`.
2. Turns the response into a typed exception: `UpstreamNotFound`, `UpstreamUnavailable`,
   `UpstreamInvalid` (`gateways/http-client/errors.ts`).
3. Parses, then calls the adapter.
4. Wraps each method in `attempt(...)`, which converts those exceptions into a `ProviderOutcome`.

A real gateway takes its settings as one explicit object, never by reading the environment itself:

```ts
export interface MineConfig {
  bouncer: BouncerOptions
  timeoutMs: number
  userAgent: string
}
```

Give every request a deadline. Pass `AbortSignal.timeout(config.timeoutMs)` to `fetch` inside
`bouncer.run`, and map the abort to `UpstreamUnavailable` so a source that hangs counts against the circuit
instead of holding a slot forever:

```ts
const res = await bouncer.run(async () => {
  try {
    return await fetchImpl(url, {
      headers: { 'User-Agent': config.userAgent },
      redirect: 'manual',
      signal: AbortSignal.timeout(config.timeoutMs),
    })
  } catch (error) {
    throw new UpstreamUnavailable('origin unreachable or too slow', 15, { cause: error })
  }
})
```

The core of the demo gateway:

```ts
async function read<T>(path: string, parse: (body: string) => T | null): Promise<T> {
  const res = await bouncer.run(async () => {
    let answer: DemoResponse
    try {
      answer = await origin(path)
    } catch (error) {
      throw new UpstreamUnavailable('demo origin unreachable', 15, { cause: error })
    }
    if (answer.status >= 500) throw new UpstreamUnavailable(`demo origin answered ${answer.status}`, 30)
    return answer
  })
  if (res.status === 404) throw new UpstreamNotFound(`not found at the origin: ${path}`)
  if (res.status !== 200) throw new UpstreamInvalid(`demo origin answered ${res.status} for ${path}`)
  const parsed = parse(res.body)
  if (!parsed) throw new UpstreamInvalid(`demo origin sent an unreadable body for ${path}`)
  return parsed
}

title: async (key) =>
  isDemoSlug(key)
    ? attempt(async () => demoTitleContractToTitle(await read(`/titles/${key}`, parseDemoTitle)))
    : NOT_FOUND,
```

Only the network call runs inside `bouncer.run`. A 404 and an unreadable body are answers, so they are
decided outside it: the origin is alive and they must not count against the circuit.

## The failure model

Every failure is one of three, and each has a fixed meaning. Choosing the right one is most of the work.

| Failure | Throw | Means | Client sees | Effect |
|---|---|---|---|---|
| `not-found` | `UpstreamNotFound` | The source said it does not exist, or the key is not one of its keys | 404 | Cached 2 minutes (negative cache) |
| `unavailable` | `UpstreamUnavailable(message, retryAfterSec, { trip? })` | Block, rate limit, 5xx, network error, timeout, open circuit, full queue | 503 with `Retry-After` | The next provider is tried; the bouncer counts it |
| `failed` | `UpstreamInvalid(message)` | The source answered something that could not be read: it changed | 502 | The next provider is tried; not cached |

- A listing (`home`, `search`, `catalog`, `category`) that fails moves on to the next provider in
  `PROVIDERS`. When all fail, `unavailable` wins (with the smallest wait), then `failed`, then `not-found`.
- `title`, `video` and the stream go only to the provider named in the id. There is no failover for them.
- The `message` is for the log. The client gets a generic `detail`, so put paths and circuit state in it,
  never secrets.
- Anything else you throw is a bug: it is not caught, becomes a 500 and goes to the log.
- An empty result is not a failure. Search with no match is `ok([])`; a page past the end is `ok` with no
  items.

Rules of thumb for a real source:

| The source did | Do |
|---|---|
| 404 or its own "not found" redirect | `UpstreamNotFound` |
| 5xx | `UpstreamUnavailable(..., 30)` |
| Connection refused, timeout, body cut | `UpstreamUnavailable(..., 15)`; read the body inside `bouncer.run` so a dropped connection counts |
| 429 | `UpstreamUnavailable(..., retryAfter, { trip: true })` with `Retry-After` clamped to a sane range |
| Block page, bare 401 or 403 on a public read | `UpstreamUnavailable(..., 60, { trip: true })` |
| Any other status, or a body that does not parse | `UpstreamInvalid` |

## Ids and keys

- An id is `provider:key`. The pattern the route accepts is `^[a-z0-9]+:[A-Za-z0-9_-]{1,200}$`, so a key is
  1 to 200 characters of letters, digits, `-` and `_`.
- The key is opaque to everything but its provider. The client never builds or parses one; it only uses
  ids it received.
- The same key space serves titles, episodes and players. The demo uses the slug for a title, `<slug>-s1e2`
  for an episode and `<slug>-player-1` for a player.
- A provider validates the format of its own keys and answers `not-found` for a key that does not match,
  **before** any request leaves. A dirty key must never reach the source.
- Do not derive keys from anything that changes (a page number, a session value). The API caches by key and
  the web stores ids on the device for history and favorites.

## Caching

The API caches, not the provider. A provider does not keep results; it answers each call and the cache in
front of it decides (`models/cache.ts`, `controllers/catalog.ts`, `controllers/player.ts`):

| Resource | Cache key | Fresh | Stale served |
|---|---|---|---|
| Home | `<provider>:home` | 5 min | +60 min |
| Search | `<provider>:search:<query>` | 30 min | +6 h |
| Catalog, category | `<provider>:catalog:<kind>:<page>`, `<provider>:category:<slug>:<page>` | 15 min | +6 h |
| Title or episode | `<provider>:title:<key>` | 15 min | +24 h |
| Resolved video | `<provider>:video:<key>` | 1 h | +5 h |

What this means when you write a provider:

- Concurrent requests for the same key become one call to you (single-flight), and an expired value is
  served at once while it refreshes in the background. You may be called after the user has left.
- Only `ok` and `not-found` are stored. `unavailable` and `failed` are never cached.
- Cached values are the normalized model, so keep them small and free of secrets. Nothing in a `Card` or
  `Title` should expire before the cache does: a signed image URL that lives 5 minutes is a bug. Only the
  video link expires, and the API renews it (see below).
- A provider that is down keeps answering from the stale cache. That is intentional.

## The Bouncer

`Bouncer` (`gateways/http-client/bouncer.ts`) is the protection of the origin. A provider owns one and
sends every request to its source through it. It is built from the `BouncerOptions` in `config.upstream`:

| Setting | Default | Effect |
|---|---|---|
| `UPSTREAM_TIMEOUT_MS` | 15000 | Deadline of one request. The `Bouncer` does not apply it: the provider does, with `AbortSignal.timeout` |
| `UPSTREAM_MAX_CONCURRENT` | 2 | Simultaneous requests to the source |
| `UPSTREAM_MIN_INTERVAL_MS` | 400 | Gap between the start of two requests |
| `UPSTREAM_MAX_QUEUE` | 50 | Above this the request is refused at once |
| `UPSTREAM_FAILURE_THRESHOLD` | 3 | Consecutive failures that open the circuit |
| `UPSTREAM_COOLDOWN_MS`, `UPSTREAM_MAX_COOLDOWN_MS` | 60 s, 15 min | Open time, doubling after a failed probe |

- Only `UpstreamUnavailable` counts as a failure. `UpstreamNotFound` and `UpstreamInvalid` are answers: the
  source is alive.
- `trip: true` opens the circuit on the first occurrence. Use it for blocks and 429s; insisting makes a
  block worse.
- While open, calls fail at once with `unavailable` and never reach the source. After the cooldown one
  probe decides whether the circuit closes.
- The demo overrides the interval to 0 (`components.ts`) because its origin is a function in the same
  process. A real provider should keep the default.

Never call the source outside `bouncer.run`, and never keep a second client that bypasses it.

## URLs from a source are hostile

Anything a source sends that turns into a URL, a path or markup must be treated as attacker input.

- **Keys** are validated before use (see "Ids and keys").
- **Iframe addresses** must be `https`. Check with `URL.canParse` and `new URL(url).protocol === 'https:'`
  and refuse the rest: `http:`, `javascript:`, `data:`, relative and protocol-relative (`//host`) addresses.
  Only the demo may return a relative `iframeUrl`: the constant path of its own placeholder page, compared
  for equality. That page is served from the site's own origin, so it must stay free of script.
- **Direct video URLs** go through the video proxy, which only fetches `https` on a domain listed in
  `VIDEO_HOSTS` (or a subdomain), follows at most 3 redirects by hand and checks every hop against the
  list again. A provider does not need to repeat that, but it must not return a URL it built from
  unchecked input.
- **Other hosts**: if the provider has to fetch a page on a host that is not its own origin (to extract a
  link, for instance), fetch only hosts it names in code, over `https`, with `redirect: 'manual'`.
- **Images** are shown by the browser, not fetched by the API. Prefer `https` URLs or `data:` images, and
  never return `javascript:` or other schemes.
- **Text** (names, synopses) is plain text: do not pass HTML through. The web renders it as text.

## The video source contract

`video(key)` returns a `VideoSource` (`models/player.ts`):

```ts
type VideoSource =
  | { kind: 'direct'; url: string; headers: Readonly<Record<string, string>> }
  | { kind: 'iframe'; url: string }
```

| Kind | The API answers `GET /v1/players/{id}` with | Then |
|---|---|---|
| `direct` | `{ type: "direct", streamUrl: "/v1/stream/{id}?t=<token>", expiresIn }` | The browser plays `streamUrl` in a `<video>`; the API proxies the bytes |
| `iframe` | `{ type: "iframe", iframeUrl }` | The web embeds the page in a sandboxed iframe; the API streams nothing |

For `direct`:

- The real URL never reaches the client. The token is bound to one player id.
- `headers` are what the video host requires (a `Referer`, say). The proxy adds `User-Agent`,
  `Accept-Encoding: identity` and the client's `Range` and `If-Range`, and passes back only
  `content-type`, `content-length`, `content-range`, `accept-ranges`, `last-modified` and `etag`.
- The host of `url` must be in `VIDEO_HOSTS`, or the proxy answers 502.
- **Renewal.** The resolved link is cached for an hour. When the host refuses a link that is older than 30
  seconds (not 200, 206 or 416), the API calls `video(key)` again once and retries, and several `Range`
  requests share that one call. So `video` must be safe to call repeatedly and must return a *fresh*
  link each time. If the new link fails too, the client gets a 502.
- Return `NotFound` for a key that is not a player, and `unavailable` or `failed` as for any other call.

The `demo` provider returns `iframe`. A direct video would need a media file, and the repository ships no
third-party media. Its placeholder page is `web/public/demo-player.html`. See `api/docs/ARCHITECTURE.md`,
"The demo provider", for why the address is a path.

## Testing a provider

Follow the layers; the demo has one file for each.

| Layer | Demo test | What it covers |
|---|---|---|
| Contract | `api/tests/contract/in/demo.test.ts` | The parsers: valid bodies, missing fields, wrong types, a body that is not JSON or not what it should be |
| Adapter | `api/tests/adapters/demo.test.ts` | Mapping, key validation, hostile addresses |
| Gateway | `api/tests/gateways/http-client/demo.test.ts` | The failure model (404, 5xx, network error, bad status, bad body, a bug that stays an exception), keys that never reach the source |
| End to end | `api/tests/e2e/*.test.ts` | Routes, cache, circuit, failover, the video proxy |

`api/bunfig.toml` requires 100% line and function coverage, so a provider needs all of them.

### Fixtures

For an HTML or JSON source keep samples you have the right to redistribute (trimmed, with no personal data)
under `api/tests/fixtures/` and parse them in the contract test. Assert on the parsed contract, then on the model the adapter makes
from it. When the source changes, a failing fixture test is how you find out; update the fixture and the
parser together.

### A fake upstream

The demo has no network, so its tests replace the origin function (`tests/support/fake-origin.ts` wraps
the built-in one, counts requests and can make it fail). A provider that uses `fetch` takes the same
approach one level down:

```ts
const provider = createMyProvider(config, clock, fakeFetch)
```

or, for the end-to-end tests, a small `Bun.serve` that serves the fixtures and a hook to make it block,
answer 429, redirect or go away, with its address as the provider's base URL.

`startApi` in `api/tests/support/harness.ts` starts the real API on a random port:

```ts
const api = startApi({
  env: { VIDEO_HOSTS: 'video.test', UPSTREAM_FAILURE_THRESHOLD: '2' },
  providers: { mine: createMyProvider(config, clock, fakeFetch) },
  fetch: fakeVideoFetch,
})
```

- `providers` adds or replaces providers by name and appends new ones to the order. It skips the
  validation `loadConfig` does on `PROVIDERS`, so a test can use a name that is not enabled by configuration.
- `origin` replaces the origin of the built-in demo provider.
- `fetch` replaces the `fetch` of the video proxy.
- `api.clock.advance(ms)` moves time without sleeping, which is how the cache, the circuit and link
  renewal are tested.
- `tests/support/fake-video.ts` is a provider and a fake video host with `Referer` checks, `Range`, `416`
  and links that expire: copy it to test a direct video.
- `tests/support/stub-provider.ts` builds a minimal `ContentProvider` for failover tests.

Test the unhappy paths first: 404, 5xx, 429, a block, a body that changed shape, a key with `../` in it, an
iframe address that is not `https`. Those are the paths that take a service down.

## Registering and enabling a provider

1. **Name it.** Add the name to `Provider` in `api/src/models/provider.ts`:

   ```ts
   export const Provider = { Demo: 'demo', Mine: 'mine' } as const
   ```

   `ContentProviders` is a `Record<Provider, ContentProvider>`, so the compiler now points at every place
   that needs an entry. `PROVIDERS` is validated against these names at boot.

2. **Write the three files** (above) and their tests.

3. **Register it** in `startSystem` in `api/src/components.ts`:

   ```ts
   const providers: ContentProviders = {
     [Provider.Demo]: createDemoProvider({ bouncer: { ...config.upstream, minIntervalMs: 0 } }, clock),
     [Provider.Mine]: createMyProvider(
       { bouncer: config.upstream, timeoutMs: config.upstream.timeoutMs, userAgent: config.upstream.userAgent },
       clock,
       fetchImpl,
     ),
     ...overrides.providers,
   }
   ```

4. **Configure it.** Add its settings (origin, credentials, anything) to `Config` and `loadConfig` in
   `api/src/config.ts` with `EnvReader`, add a test in `api/tests/config.test.ts`, and document the variables
   in `api/.env.example`, `api/README.md` and `docs/DEPLOY.md`.

5. **Allow its video hosts.** Set `VIDEO_HOSTS` to the domains of every direct video your provider returns:

   ```sh
   VIDEO_HOSTS=cdn.example.com,media.example.org
   ```

6. **Enable it.** `PROVIDERS` lists the enabled providers in order of preference:

   ```sh
   PROVIDERS=mine,demo
   ```

   The first provider answers the listings (`home`, `search`, `catalog`, `category`); the next ones are the
   failover. Leave `demo` out of the list in production unless you want the sample catalog as a fallback.
   An unknown name stops the API at boot.

7. **Check the web.** The genre hub links to the slugs in `web/src/logic/genres.ts`; edit that list to the
   categories your provider has. Run `bun run check` in `api/` and in `web/`.

An id carries its provider. Reordering providers never breaks a stored id; removing a provider from
`PROVIDERS` makes its ids answer 404.

## Checklist

- [ ] Three files and a helper file only if needed; names carry the provider name.
- [ ] Every request goes through `bouncer.run`; blocks and 429s use `trip: true`.
- [ ] Keys are validated before any request; a bad key is `not-found`.
- [ ] Parsers never throw and return `null` for a body they do not recognise.
- [ ] Iframe addresses are `https`; direct video hosts are in `VIDEO_HOSTS`.
- [ ] `video(key)` returns a fresh link every call.
- [ ] Tests for every layer, the failure model and the unhappy paths; `bun run check` is green in `api/` and `web/`.
- [ ] The content is yours to serve.
