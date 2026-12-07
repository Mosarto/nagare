# Architecture

This service follows Capsule Architecture: a pure core surrounded by a shell that does all the I/O.
The source code has no comments, so this file holds the reasons behind each choice.

## Layers

```text
src/
  models/        CORE   domain types and `as const` constants. No library, no I/O.
  logic/         CORE   pure, synchronous functions: rules and decisions.
  controllers/   CORE   one file per concept. `async (input, components) => result`.
  contract/      SHELL  shapes at the boundaries
    in/                 what arrives: route schemas and each provider's HTML or JSON (tolerant)
    out/                what the API returns (strict, filled field by field)
    db/                 SQLite tables and rows
  adapters/      SHELL  pure translation between contract and model, named `aToB`
  db/            SHELL  one function per query, `db` first, named with SQL verbs
  gateways/      SHELL
    http-server/        INBOUND: Elysia (edge, errors, auth, HTTP cache, routes)
    http-client/        OUTBOUND: providers, bouncer, video proxy
    cache/ token/ password/ rate-limit/ clock/ logger/
  components.ts  composition root: declares `Components` and builds everything
  config.ts      environment variables, validated at boot
  main.ts        boot, periodic purge and graceful shutdown
```

| Layer | May import |
|---|---|
| `models` | `models` |
| `logic` | `models`, `logic` |
| `controllers` | `models`, `logic`, `db`, outbound gateways, the `Components` type |
| `contract` | `contract`, libraries |
| `adapters` | `contract`, `models`, `adapters` |
| `db` | `contract`, `models`, `adapters`, `db`, libraries |
| inbound gateway | `controllers`, `models`, `adapters`, `contract`, `gateways`, libraries, the `Components` type |
| outbound gateway | `models`, `adapters`, `contract`, `gateways`, libraries |

`tests/architecture.test.ts` checks the matrix, the purity of `models`, `logic` and `adapters`, and the
ban on `enum`. It also feeds the checker one sample of each violation, so a checker that stopped
working would fail the suite.

What the layers buy:

- **Controllers know no contract and no adapter.** Models go in and models come out. The route
  translates to JSON with an adapter.
- **An expected outcome is a value, not an exception.** Controllers return `Either`
  (`{ ok: true, value } | { ok: false, error }`). "Not found", "provider down" and "wrong password"
  are typed failures. Exceptions are for bugs and for a database that is down.
- **The route picks the HTTP status.** It opens the result with `valueOrThrow` and throws a `Problem`,
  which the `errors` plugin writes as `application/problem+json`. A controller never mentions HTTP.
  `AUTH_PROBLEMS` is a `Record<AuthFailure, …>`, so a new failure without a status does not compile.
- **The core declares few interfaces for the shell:** `ContentProvider`, `Cache`, `Clock` and `Logger`.
  It needs `ContentProvider` because it picks a provider by a name it only learns at run time.
  Everything else is a function that takes `components` last.

## Providers

A provider is an origin site. The API is not built around one of them: each provider translates its
site into one normalized model, and the client always receives the same contract.

| File | Role |
|---|---|
| `contract/in/<name>.ts` | The shape of the site (HTML or JSON) and a tolerant parser. Every dependency on the site's layout lives here. |
| `adapters/<name>.ts` | Pure translation from the site's shape to `models/content.ts`. Site vocabulary ends here. |
| `gateways/http-client/<name>.ts` | I/O behind the provider's own bouncer. Implements `ContentProvider`. |

A provider may have helper files that carry its name (the demo provider has
`gateways/http-client/demo-catalogue.ts`, its built-in origin). The step by step guide is
[../../docs/PROVIDERS.md](../../docs/PROVIDERS.md).

### What comes in

A provider method returns a `ProviderOutcome`: the normalized value, or one of three failures.

| Failure | Meaning | HTTP |
|---|---|---|
| `not-found` | The provider said it does not exist. | 404 |
| `unavailable` (with `retryAfterSec`) | Block, rate limit, 5xx, network error, open circuit or full queue. Worth trying another provider. | 503 |
| `failed` (with `reason`) | The provider answered something we could not read. The site changed. | 502 |

A provider knows nothing about routing or about other providers. It validates the format of its own
keys and answers `not-found` for a key that does not match, so a dirty key never reaches the site.
A link that does not look like a key of the site does not become an id, because the API would refuse
its own id later.

### What goes out

- **Ids are `provider:key`** (`demo:lanternfish-harbor`, `demo:lanternfish-harbor-s1e1-player-1`). Inside, an id is a
  `ContentRef { provider, key }`. The key is opaque to everything but its provider.
- **Listings and search** (`/home`, `/search`, `/catalog`, `/categories`) try the providers in the
  order of `PROVIDERS`. The first one that answers wins, and the response carries `provider`.
- **Title, player and stream** go to the provider named in the id. There is no failover here: a key of
  one provider means nothing to another. An unknown or disabled provider is a 404.
- **When all fail**, `worstFailure` picks what to tell the client: unavailable wins, with the smallest
  `Retry-After`, because a retry is worth it; then failed; not-found only when every provider said so.
- **The stale cache of the first provider beats failover.** A stale value is returned as a success, so
  the next provider is tried only when the first has nothing to serve. This favours a stable, instant
  answer over freshness. To invert it, change `fromFirstAvailable` in `controllers/catalog.ts`.
- **The failure reason stays in the log.** `reason` holds site paths and circuit state. The client
  gets a generic `detail`.

### Adding a provider

1. Add the name to `Provider` in `models/provider.ts`. `ContentProviders` requires one entry per name,
   so the compiler points at what is missing.
2. Write `contract/in/<name>.ts`, `adapters/<name>.ts` and `gateways/http-client/<name>.ts`, mirroring
   demo. Reuse `Bouncer`, the `Upstream*` errors and `attempt`.
3. Register it in `components.ts`, add its settings to `config.ts` and its video domains to `VIDEO_HOSTS`.
4. Add fixtures, write the tests, then enable it in `PROVIDERS`.

## The demo provider

`demo` is the reference implementation and the default, so a fresh clone works with no network.

- **It follows the real shape.** The built-in catalog (`gateways/http-client/demo-catalogue.ts`) plays
  the origin: it answers a path with a status and a JSON body. The gateway reads that through the
  `Bouncer`, parses it with the tolerant parsers of `contract/in/demo.ts` and translates it with
  `adapters/demo.ts`. Nothing is shortcut, so every failure in the failure model can be produced by
  swapping the origin function in a test (`createDemoProvider(config, clock, origin)`).
- **No request spacing.** `components.ts` starts its bouncer with `minIntervalMs: 0`. The spacing exists to
  spare a remote site; here the origin is a function in the same process.
- **Covers are generated.** The adapter turns `art` (a hue and an initial) into a small SVG data URI. The
  initial must be a single letter when parsed, so a hostile origin cannot inject markup. No third-party
  artwork ships.
- **Video is an `iframe`.** A direct video would need a media file, and a tiny valid one cannot be
  generated without third-party media. The placeholder is `web/public/demo-player.html`, served by the
  web app, so the address is a path (`/demo-player.html`) and the web container's Content-Security-Policy
  allows framing by its own origin (`frame-src 'self' https:`, `frame-ancestors 'self'`).
- **Category slugs** are the ones the web genre hub links to (`web/src/logic/genres.ts`). The origin
  answers 404 for any other slug.

## Protecting the origin

An origin can rate-limit or block a client that asks too much. This is what takes an API like this one
down most often, so every request to an origin goes through that provider's `Bouncer`.

| Protection | Default | Effect |
|---|---|---|
| Concurrency | 2 | At most 2 simultaneous requests to the site. |
| Spacing | 400 ms | Minimum gap between the start of two requests, to keep the load on the origin low. |
| Queue | 50 | Above this the request is refused at once (backpressure) rather than piling up. |
| Circuit breaker | 3 failures | Opens the circuit: no request leaves until the cooldown ends. |
| Cooldown | 60 s, doubling up to 15 min | Then a single probe (half-open) decides whether it closes. |

- A block page, a bare 401 or 403 on a public read, and a 429 should open the circuit on the first
  occurrence: the provider throws `UpstreamUnavailable` with `trip: true`. Insisting only makes a block
  worse. The `Retry-After` of the origin stretches the cooldown when it asks for more.
- A 5xx or a network error counts toward the threshold. A connection that drops while the body is
  being read is a network error too.
- A 404 and unreadable HTML are answers: the origin is alive, so they do not open the circuit. On a
  probe they close it.
- When the circuit opens, the queued requests are refused at once and never reach the origin.
- A request that left before the circuit opened and comes back fine does not close it. Only the probe
  does.

## Cache

`MemoryCache` stores provider outcomes, keyed by provider (`demo:home`, `demo:title:<key>`). It holds
the normalized model, never a contract or HTML.

| Resource | Fresh for | Still served (stale) for |
|---|---|---|
| Home | 5 min | +60 min |
| Search | 30 min | +6 h |
| Catalog and categories | 15 min | +6 h |
| Title or episode | 15 min | +24 h |
| Resolved video link | 1 h | +5 h |
| `not-found` | 2 min | no stale |

- **LRU** bounded by `CACHE_MAX_ENTRIES`. A `Map` keeps insertion order, so reinserting an entry marks
  it as used and the first key is the least recently used.
- **Stale-while-revalidate:** an expired value inside its stale window answers at once and refreshes in
  the background. The long stale windows keep the API answering while a provider is blocked.
- **Stale-if-error:** when the refresh fails, the old value keeps answering.
- **Single-flight:** simultaneous requests for the same key become one call to the provider.
- **Negative cache:** `not-found` is kept for 2 minutes, so a missing key is not one origin request per
  API request. `unavailable` and `failed` are never stored.
- **Backoff:** a background refresh that failed waits 15 seconds before trying again, to spare the
  origin and the log.
- **Search keys are normalized** (trimmed, spaces collapsed, lowercased), so `"Kitewind "` and `"kitewind"`
  share one entry.

### HTTP cache

Catalog routes answer through `cachedJson`: a weak `ETag` and
`Cache-Control: private, max-age=60, stale-while-revalidate=300`. Content is the same for every visitor,
but the response carries that client's `X-Request-Id` and `RateLimit-*` headers, so only the browser
may keep it. To put a shared cache in front, strip those headers there and switch to `public`. `If-None-Match` accepts a list, `*` and weak comparison (RFC 9110
§13.1.2), and a match answers 304 without a body.

The JSON and the ETag are memoized in a `WeakMap` keyed by the model object. The application cache
returns the same object while it is valid, so a cache hit does not translate to a contract, serialize
or hash again. The entry disappears with the object.

Routes that return a token, a session or a video link use `Cache-Control: no-store`.

## Video

The real video link never leaves the server. The client receives `/v1/stream/<id>?t=<stream token>`
and the API proxies the bytes.

- A video host may require a `Referer`, or hand out links that expire or are bound to the IP that
  resolved them. The provider returns a `VideoSource` with the URL and the headers the video origin
  requires, so the proxy knows nothing about any site.
- A provider that cannot extract a direct link falls back to an `iframe` source: the client embeds the
  page and the API streams nothing.
- The proxy passes `Range` and `If-Range`, so the player can seek and resume. It asks for no
  compression, so the `Content-Length` and `Content-Range` it passes on match the bytes. Only the
  headers a player needs are passed back.
- The body is streamed straight from the origin to the client. A client that disconnects cancels the
  download at the origin. The timeout covers the response headers, not the body.
- **Renewal:** when the origin refuses a link that is older than 30 seconds, the API resolves a new one
  once and retries. A link resolved less than 30 seconds ago is not stale: if it fails, the problem is
  something else and renewing would not help. Several `Range` requests that hit an expired link share
  one renewal through the cache's single-flight.

### A provider that reads HTML treats every URL in it as hostile

Anything a provider reads from a page can be written by someone else, so a URL found there is never
trusted as it is.

- The video proxy only fetches `https` on a domain of `VIDEO_HOSTS` or a subdomain of it. Redirects are
  followed by hand, at most 3, and every hop goes through the allowlist again, because video hosts move
  between servers with a 302.
- A page a provider fetches on a host other than its own origin is fetched only on a host the provider
  names in code, with redirects off.
- An iframe URL read from an origin that is not `https` is not sent to the client. The demo provider
  is the one exception, and only for the constant address of its placeholder page.

## Authentication

- **Access token:** HS256 JWT, 15 minutes, audience `nagare-api`. The algorithm is pinned at
  verification, so `alg: none` and algorithm confusion are refused.
- **Accounts are optional.** Content is public; an account exists only for what belongs to a user.
- **Refresh cookie:** the refresh token reaches the browser only as an `httpOnly`, `Secure`,
  `SameSite=Strict` cookie scoped to `/v1/auth`, never in a response body, so a script injected in the
  page cannot read it. Such a script could still call `/refresh` and read the access token from the body:
  the cookie limits the theft to the life of the page, it does not make XSS harmless. `SameSite=Strict` stops another site from using it, and the API sends no
  `Access-Control-Allow-Credentials`. This requires the site and the API on the same site. `refresh` and `logout` also refuse a request whose
  `Sec-Fetch-Site` is not `same-origin`, because `SameSite` trusts sibling subdomains. A failed
  refresh and a logout clear the cookie, and a cookie with the wrong shape is a 401, never a 400, so a
  broken cookie cannot lock the browser out. The access token goes in the body and lives in memory.
- **Refresh token:** an opaque random value of 32 bytes, stored only as its SHA-256. Each use rotates
  it. Reusing a rotated token points to theft and revokes the whole family, which is every session
  derived from that login. The revocation is a conditional update, so two simultaneous uses cannot both
  win.
- **Stream token:** a 6-hour JWT with audience `nagare-stream`, bound to one player by the `pid` claim
  (`provider:key`). It travels in the query string because `<video>` cannot send an `Authorization`
  header. The separate audience means a stream token does not open the rest of the API.
- **Passwords:** argon2id with OWASP parameters (19 MiB, 2 iterations). A login for an unknown email
  verifies against a dummy hash, so the response time does not reveal whether the account exists.
- **Sign-up race:** emails are normalized. Two simultaneous sign-ups with the same email are settled by
  the unique index; `insertUser` returns `false` rather than throwing.

## The HTTP edge

- **Rate limit:** a token bucket per IP and per category, plus one per user on authenticated routes
  (today only `/v1/auth/me`; content is public and limited per IP),
  which stops one user from spreading requests across several IPs. The tight `auth` bucket covers only
  `login` and `register`, where a password is being tested. `refresh` runs on every page load of a
  signed-in visitor and its token cannot be guessed, so it uses the general bucket. The bucket map is
  bounded and evicts the oldest key, so rotating IPs cannot fill the memory. A clock that goes back
  (an NTP adjustment) does not empty a bucket.
- **Client IP:** with `TRUST_PROXY`, the API uses the last address of `X-Forwarded-For`. That is the one
  our proxy saw; the client can forge the earlier ones.
- **Errors:** every error is RFC 9457 with a `requestId`. The detail of an unexpected error goes only
  to the log. An invalid token answers `WWW-Authenticate: Bearer error="invalid_token"` (RFC 6750 §3.1).
- **Logs:** one JSON line per event. The access log never includes the query string, because the
  stream token is in it.
- **Body limit:** 16 KB. The largest legitimate body is a login, and above the limit Bun answers 413
  without reading the rest.
- **Idle timeout:** 120 seconds. The Elysia default of 30 seconds cuts good connections that are
  waiting in the origin queue or holding a paused video.
- **Readiness:** a provider with an open circuit does not take the API out of rotation; it keeps
  serving the cache and the other providers. Only a database that does not answer returns 503.
- **Shutdown:** on `SIGTERM` the server stops accepting connections and waits for the ones in flight,
  but an open video stream gets 10 seconds, so it cannot hold the process forever.

## Storage

SQLite in WAL mode, so reads do not block writes. `synchronous = NORMAL` is safe against corruption
with WAL and avoids one `fsync` per login on the main thread. `db.query()` caches the prepared
statement by its SQL text. Columns are snake_case.

## Elysia 1.4 pitfalls

- **Schemas are built by factories** (`contentParams()`, `pageQuery()`, `credentialsBody()`). Elysia
  mutates a schema object when it compiles a route; reusing the object in a second route throws
  `TypeError: Attempting to change configurable attribute of unconfigurable property`.
- **`t.UnionEnum` in params** throws the same error. Use `t.String({ pattern: '^(a|b)$' })`.
- **No `default` on an optional query field.** Use `?? 1` in the handler.
- **`onRequest` is always global** and takes no `{ as }`. `onAfterResponse` and `onError` need
  `{ as: 'global' }` or `{ as: 'scoped' }` to apply outside their plugin.
- `bun test` without `--coverage` prints no coverage table. Use `bun run test`.

## Known limits

- **Only the demo provider ships.** The structure and the failover are tested with a stub second
  provider. With one provider, that provider down and an empty cache is a 503.
- **No equivalence between providers.** The same anime on two providers is two ids. Merging catalogs
  would need a canonical id of our own.
- **Pagination can switch provider** between page 1 and page 2 if the first one goes down in between.
  The response says which `provider` answered, but the client cannot pin one.
- **`failed` is not cached.** A site that changed its HTML gets one request per API request, bounded
  by the bouncer, until the parser is fixed.
- **Missing keys take cache room** for 2 minutes each. An anonymous client can evict good entries
  within the 120 requests per minute per IP limit.
- **No login limit per account,** only per IP.
- **Two refreshes at once end the session.** The access token lives in memory, so every tab refreshes
  on load. Two tabs that send the same cookie at the same time look like a reused token, and the family
  is revoked. The site must serialize refresh across tabs (Web Locks). A grace window on the server
  would remove the need.
- **Streams are not capped per IP** in bytes or in concurrency, only in requests, and anyone may open
  one.
- **The `Secure` cookie on plain HTTP.** Chrome and Firefox accept it on `http://localhost`; Safari does
  not, so login does not persist there in local development.
- **Refresh on a legitimate retry.** If the response of `/refresh` is lost and the app repeats the
  request, the session ends, as if the token were stolen.
- **Stream token.** It lasts 6 hours and travels in the URL. Whoever copies the URL can watch until it
  expires, and concurrent streams are limited by requests per IP. It is not bound to a user: anyone may open a
  player.
- **One process.** The cache, the rate limit and the circuit live in memory, and SQLite is a local
  file. To scale out, put Redis behind `Cache` and the limiter, and move the tables to Postgres.
- **Cache size** is bounded by entry count, not by bytes.
- **No compression.** Bun does not compress responses; put a reverse proxy in front.
- **HTML parsing** in a provider runs on the event loop, so a very large page delays every other request. No provider here parses HTML; measure before adding one.
- **OpenAPI** declares no response schemas, and the rate limit headers follow the older draft names
  (`RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`).
- **The demo provider has no video.** Its players are `iframe` sources that open a placeholder page.
