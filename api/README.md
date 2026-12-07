# Nagare API

An anime API on top of providers (origin sites): catalog, covers, search, seasons, episodes and
players, with a video proxy, caching, origin protection and optional user accounts with JWT. Each
provider translates its source into one normalized model, and the client always receives the same
contract.

The repository ships one provider, `demo`: a small built-in catalog with no network access, so a fresh
clone installs, passes its gates and runs with nothing else to set up. It is also the reference
implementation. To serve real content, write a provider for a source you have the right to use; the
guide is [../docs/PROVIDERS.md](../docs/PROVIDERS.md). The repository ships no provider for any third-party
site.

Built with Bun 1.4 and Elysia 1.4 on Capsule Architecture. The layers, the provider model and the
reasons behind each choice are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

```text
                          +-> demo provider -> bouncer + circuit breaker -> built-in catalog
client -> API -> cache ---+
           |              +-> next provider in the order, when the previous one does not answer
           +-> video proxy -> video hosts of the enabled providers (VIDEO_HOSTS allowlist)
           +-> SQLite (users, refresh tokens)
```

## Requirements

- [Bun](https://bun.sh) 1.4.4 or newer.
- Docker, to run the container.

## Commands

| Command | What it does |
|---|---|
| `bun install` | Install the dependencies |
| `bun run dev` | Run the API, reloading on changes |
| `bun run start` | Run the API |
| `bun run test` | Run every test with coverage; fails below 100% |
| `bun run typecheck` | `tsc --noEmit`, strict |
| `bun run lint` | Biome (lint and format) |
| `bun run check` | typecheck, lint and tests: the gate before any delivery |

Copy `.env.example` to `.env` and set `JWT_SECRET` before the first run. The default provider is `demo`, so nothing else is needed. The API listens on
<http://localhost:3000>, with interactive documentation at `/docs` and the OpenAPI JSON at `/docs/json`.

## Running in a container

Copy `.env.example` to `.env`, set `JWT_SECRET`, then start the API with Docker Compose:

```sh
docker compose up --build -d
```

The port is published on `127.0.0.1` only.

- Two-stage build on `oven/bun:1.4.4-slim`, with production dependencies only.
- Runs as the unprivileged `bun` user, with `cap_drop: ALL`, `no-new-privileges` and a read-only
  filesystem. Only the database volume and `/tmp` are writable.
- The healthcheck calls `/health/live` with Bun, because the slim image has no curl.
- Bun is PID 1 and receives `SIGTERM`: it finishes the requests in flight and closes the database.
- Limits: 1 CPU and 512 MB.
- The SQLite database lives in the `nagare-data` volume, which survives `compose down`.

## Endpoints

Content is public: catalog, titles, players and stream need no account. An account is optional and
exists for what belongs to a user. Only `/v1/auth/me` requires `Authorization: Bearer <accessToken>`.
The refresh token travels only in an `httpOnly` cookie scoped to `/v1/auth`, so the API and the site
must be served on the same site. `/v1/stream/*` takes a stream token in the URL.

| Method | Route | Description |
|---|---|---|
| `POST` | `/v1/auth/register` | Create an account and start a session (201) |
| `POST` | `/v1/auth/login` | Access token (15 min) in the body, refresh token (30 days) in the cookie |
| `POST` | `/v1/auth/refresh` | Exchange the refresh cookie for a new access token (rotation) |
| `POST` | `/v1/auth/logout` | Revoke the session (204, idempotent) |
| `GET` | `/v1/auth/me` | The signed-in user |
| `GET` | `/v1/home` | Slides and sections of the home screen |
| `GET` | `/v1/search?q=` | Search by name (2 to 100 characters) |
| `GET` | `/v1/catalog/{animes\|movies}?page=` | Paginated catalog (`animes` is the series catalog) |
| `GET` | `/v1/categories/{slug}?page=` | Titles of a genre (the demo provider serves `acao`, `aventura`, `comedia`, `drama`, `fantasia`, `misterio`, `romance`, `sci-fi`, `slice-of-life`, `sobrenatural` and `esporte`) |
| `GET` | `/v1/titles/{id}` | Anime, movie or episode: synopsis, genres, seasons, episodes, players |
| `GET` | `/v1/players/{id}` | Open a player: `direct` (our stream URL) or `iframe` |
| `GET` | `/v1/stream/{id}?t=` | Video through the proxy, with `Range` |
| `GET` | `/health/live` | Liveness |
| `GET` | `/health/ready` | Readiness, with the state of each provider and of the cache |

A typical flow:

```text
GET  /v1/home                      -> { provider, slides, sections: [{ title, items: [{ id, title, image }] }] }
GET  /v1/titles/demo:lanternfish-harbor          -> seasons and episodes, each with its id
GET  /v1/titles/demo:lanternfish-harbor-s1e1     -> players: [{ id, name }]
GET  /v1/players/demo:lanternfish-harbor-s1e1-player-1
                                                 -> { type: "iframe", iframeUrl: "/demo-player.html" }
GET  /v1/players/<id of a direct player>         -> { type: "direct", streamUrl: "/v1/stream/<id>?t=...", expiresIn }
<video src="/v1/stream/<id>?t=...">
```

Ids are `provider:key`. A client never builds an id; it uses the ones it received. Listings and search
carry a `provider` field that says which provider answered.

## Errors

Every error is [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457) `application/problem+json`:

```json
{
  "type": "https://httpstatuses.io/503#upstream_unavailable",
  "title": "Service Unavailable",
  "status": 503,
  "detail": "no provider can answer right now",
  "instance": "/v1/catalog/movies",
  "requestId": "01a24b8c-4109-7564-a584-6e580000c807"
}
```

| Status | When |
|---|---|
| 400 | Invalid parameter or body (with an `errors` list), malformed JSON |
| 401 | No token, invalid or expired token, reused refresh token |
| 404 | Unknown title or player, or an unknown provider in the id |
| 409 | Email already registered |
| 413 | Body over 16 KB |
| 429 | API rate limit (with `Retry-After`) |
| 502 | The provider answered something we could not read |
| 503 | No provider can answer: block, outage or open circuit (with `Retry-After`) |
| 500 | A bug. The detail goes to the log, never to the client |

Every response carries `X-Request-Id`, which also appears in the log. Responses under `/v1` carry
`RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset`.

## Configuration

The configuration is validated at boot. Every problem is reported together, and the API does not
start with an invalid value. See `.env.example`.

| Variable | Default | Notes |
|---|---|---|
| `JWT_SECRET` | required | At least 32 characters |
| `HOST` / `PORT` | `0.0.0.0` / `3000` | |
| `DB_PATH` | `./data/nagare.sqlite` | `:memory:` in tests |
| `PROVIDERS` | `demo` | Enabled providers, in order of preference |
| `UPSTREAM_TIMEOUT_MS` | `15000` | `UPSTREAM_*` applies to each provider |
| `UPSTREAM_MAX_CONCURRENT` | `2` | |
| `UPSTREAM_MIN_INTERVAL_MS` | `400` | Not applied to `demo`, which has no remote origin to spare |
| `UPSTREAM_MAX_QUEUE` | `50` | |
| `UPSTREAM_FAILURE_THRESHOLD` | `3` | |
| `UPSTREAM_COOLDOWN_MS` / `UPSTREAM_MAX_COOLDOWN_MS` | `60000` / `900000` | |
| `CACHE_MAX_ENTRIES` | `5000` | |
| `JWT_ISSUER` | `nagare-api` | |
| `JWT_ACCESS_TTL_SEC` / `JWT_REFRESH_TTL_SEC` / `JWT_STREAM_TTL_SEC` | `900` / `2592000` / `21600` | |
| `RATE_LIMIT_API` / `_AUTH` / `_STREAM` / `_USER` | `120/60`, `10/60`, `600/60`, `240/60` | `<requests>/<seconds>`. `_AUTH` covers login and sign-up; `_USER` covers `/v1/auth/me` |
| `TRUST_PROXY` | `false` | Set to `true` behind one reverse proxy |
| `CORS_ORIGINS` | empty | Comma-separated list |
| `VIDEO_HOSTS` | empty | Domains the video proxy may fetch from. The demo provider needs none; list the video hosts of every provider that returns direct video |
| `DOCS_ENABLED` | `true` | |

## Tests

Tests live outside `src` and mirror its tree (`tests/logic`, `tests/adapters`, `tests/contract`,
`tests/controllers`, `tests/db`, `tests/gateways`).

- **End to end** (`tests/e2e`): start the real API on a random port. Catalog, cache and resilience run
  against the `demo` provider; `tests/support/fake-origin.ts` wraps its built-in origin to count requests
  and to make it fail on demand. The video proxy runs against a fake provider and a fake video host
  (`tests/support/fake-video.ts`) with a `Referer` check, `Range` and links that expire.
- **Failover** (`tests/e2e/failover.test.ts`): a stub second provider joins the order; the tests take
  `demo` down and check who answers.
- **Provider** (`tests/contract/in/demo.test.ts`, `tests/adapters/demo.test.ts`,
  `tests/gateways/http-client/demo.test.ts`): one file per layer of the reference provider, the pattern a
  new provider copies.
- **Architecture** (`tests/architecture.test.ts`): the dependency matrix and the purity of the core.

`TestClock` moves time forward without sleeping. `bunfig.toml` requires 100% of lines and functions.
