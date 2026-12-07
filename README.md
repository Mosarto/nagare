<div align="center">

<img src="web/public/icon-192.png" alt="Nagare logo" width="96" height="96">

# Nagare

**A self-hostable anime streaming platform where the color is yours, the data stays on your device and a direct video link never leaves the server.**

[![ci](https://github.com/Mosarto/nagare/actions/workflows/ci.yml/badge.svg)](https://github.com/Mosarto/nagare/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Bun](https://img.shields.io/badge/runtime-Bun%201.4-black?logo=bun)](https://bun.sh)
[![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)](api/tsconfig.json)

<br>

<img src="docs/media/hero.gif" alt="The Nagare home screen: a hero carousel, rows of titles and navigation lit by an animated mesh gradient" width="860">

<sub>Recorded with a private provider. The repository ships a demo catalog.</sub>

</div>

Nagare (流れ, "flow") is two projects in one repository: an API (`api/`, Bun and Elysia) and a site (`web/`, Vite and React 19). The API talks to content sources, called providers, behind one interface and serves a single normalized contract. The repository ships one provider, `demo`, with a small built-in catalog, so a fresh clone runs with nothing else to set up. The site is a single-page app that calls only relative URLs on its own origin. Nagare is pre-1.0. The interface is in Brazilian Portuguese.

## Why Nagare

- **The primary color belongs to the viewer.** Every highlight (navigation, buttons, active tabs, the home band) is a window onto one animated mesh gradient derived from the color the viewer picks.
- **Content is public, an account is optional.** Catalog, titles and playback need no sign-in. Progress, history, favorites and preferences stay on the device and can be exported and cleared.
- **It keeps answering when a source does not.** Providers are tried in order and fail over, and the origin sits behind a concurrency limit, a request queue, a circuit breaker and a layered cache with stale-while-revalidate.
- **A direct video link never leaves the server.** For a direct source the browser receives a short-lived stream token and the API proxies the bytes, with `Range` support and a host allowlist. Embeddable players load in a sandboxed iframe.
- **Both projects hold a strict gate.** Typecheck, lint and tests run on every pull request and every push to `main`, and the API requires 100% line and function coverage.

## Tour

### Home

<img src="docs/media/home.gif" alt="Scrolling the home screen: hero carousel, continue watching, favorites and numbered ranking rows" width="720">

The home page has a hero carousel, a "continue watching" row and a favorites row (both read from the device) and the sections the API returns. A section whose title carries a ranking renders as a numbered row. The home band and the navigation light up as mesh windows.

### Title page

<img src="docs/media/title.gif" alt="A title page with synopsis, genres, season tabs and an episode list in ranges of 50" width="720">

A title page shows the synopsis, genres and episodes grouped by season and by range of 50. Season and range live in the URL, so a reload restores them. Hovering a card prefetches its title, limited to one request in flight and ten a minute.

### Player

<img src="docs/media/player.gif" alt="The video player with theater mode, episode panel and up-next card" width="720">

The player resumes where you stopped, supports keyboard shortcuts and Media Session controls, has a theater mode and shows an up-next card with an autoplay countdown. A direct stream plays in the native `<video>` element; other players load in a sandboxed iframe.

### Search

<img src="docs/media/search.gif" alt="Typing in the search field and picking a suggestion" width="720">

Search validates the query (2 to 100 characters) before sending any request, keeps recent searches on the device and offers suggestions as you type. `/` focuses the field from anywhere.

### Your color

<img src="docs/media/theme.gif" alt="Changing the primary color in settings and watching every highlight repaint" width="720">

The primary color is stored on the device and applied before the first paint. Changing it repaints every window on screen, and the text color on a window flips between dark and light to keep contrast. A switch in settings freezes the animation, and reduced-motion preferences are respected.

## Architecture

The browser talks to one origin. A reverse proxy sends `/v1` and `/health` to the API and every other path to the static site, so there is no cross-origin traffic and no CORS configuration is needed in production.

```mermaid
flowchart LR
    B[Browser] -->|one origin| P[Reverse proxy]
    P -->|"/"| W[Web static files]
    P -->|"/v1, /health"| A[API]
    A --> C[(Cache)]
    C -->|miss| PR[Provider]
    PR -->|bouncer and circuit breaker| O[Origin]
    A -->|stream token| V[Video proxy]
    V --> O
    A --> D[(SQLite)]
```

Both projects follow Capsule Architecture: a pure core (models, logic, controllers) inside a shell that does all the I/O. An architecture test in each project checks the import matrix, the purity of the core and the ban on `enum`.

| Layer | Role | Where |
|---|---|---|
| `models` | Domain types and constants. No I/O. | core |
| `logic` | Pure, synchronous rules. | core |
| `controllers` | Use cases that return a value or an `Either`. | core |
| `contract` | Shapes at the boundaries (what arrives, what leaves, database rows). | shell |
| `adapters` | Pure translation between contract and model. | shell |
| `db` | One function per SQL query (API). | shell |
| `gateways` | HTTP server and client, cache, tokens, rate limit, clock, logger (API); HTTP client and device storage (web). | shell |
| `interface` | React routes, screens, components and the mesh (web). | shell |

An expected failure ("not found", "provider down") is a typed value, never an exception. The reasons for each choice are in [api/docs/ARCHITECTURE.md](api/docs/ARCHITECTURE.md) and [web/docs/ARCHITECTURE.md](web/docs/ARCHITECTURE.md). The visual rules are in [web/docs/DESIGN.md](web/docs/DESIGN.md).

## Quick start

You need [Bun](https://bun.sh) 1.4.4 or newer.

```sh
git clone https://github.com/Mosarto/nagare.git
cd nagare
```

Start the API on <http://localhost:3000>. `JWT_SECRET` is the only required variable and must have at least 32 characters.

```sh
cd api
bun install
JWT_SECRET="$(bun -e "console.log(require('crypto').randomBytes(48).toString('base64url'))")" bun run dev
```

In PowerShell:

```powershell
cd api
bun install
$env:JWT_SECRET = bun -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"; bun run dev
```

You can also copy `api/.env.example` to `api/.env` and set `JWT_SECRET` there. Interactive API documentation is at <http://localhost:3000/docs>.

In a second terminal, start the site on <http://localhost:5173>. Vite proxies `/v1` and `/health` to the API.

```sh
cd nagare/web
bun install
bun run dev
```

Open <http://localhost:5173>. The `PROVIDERS` variable chooses which providers are enabled, in order of preference. It defaults to `demo`, a built-in catalog that needs no network and no external source, so the site has titles straight away. The demo episodes open a placeholder player served by the site (`/demo-player.html`).

### Run with Docker

One command runs the API, the site and a reverse proxy that serves both on one origin. Generate a secret, then build and start:

```sh
export JWT_SECRET="$(openssl rand -base64 48)"
docker compose up --build
```

In PowerShell:

```powershell
$env:JWT_SECRET = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
docker compose up --build
```

Open <http://localhost:8080>. `compose.yaml` publishes the proxy on `127.0.0.1` only and keeps the database in a named volume. Sign-in needs HTTPS or `localhost`: the refresh cookie is `Secure` and the site sends HSTS, so a browser that opens it on a plain `http://` address other than `localhost` will not keep a session.

To build the images on their own, run `docker build -f api/Dockerfile api -t nagare-api:local` and `docker build -f web/Dockerfile . -t nagare-web:local`. The API image takes its context from `api/`; the web image needs the repository root because it reads the API contract types. `api/compose.yaml` runs the API alone.

## Repository layout

```text
api/                Bun and Elysia API
  src/              models, logic, controllers, contract, adapters, db, gateways
  tests/            mirrors src, plus e2e and architecture tests
  docs/             ARCHITECTURE.md
  Dockerfile, compose.yaml, .env.example
web/                Vite and React 19 site
  src/              models, logic, controllers, contract, adapters, gateways, interface
  tests/            mirrors src, plus the architecture test
  docs/             ARCHITECTURE.md, DESIGN.md
  public/           static files, including robots.txt and the demo player
  Dockerfile, Caddyfile
deploy/             Caddyfile of the reverse proxy in compose.yaml
compose.yaml        Runs the API, the site and the proxy with one command
docs/
  DEPLOY.md         Deployment guide
  PROVIDERS.md      How to write a provider
  media/            README images
.github/            CI workflow, Dependabot, issue and pull request templates
CONTRIBUTING.md, CODE_OF_CONDUCT.md, SECURITY.md, LICENSE
```

## Configuration

The API reads its configuration from environment variables, validates all of them at boot and reports every problem together. It refuses to start on an invalid value. The full table, with defaults, is in [api/README.md](api/README.md#configuration), and every variable is listed in [api/.env.example](api/.env.example). The site has one optional runtime variable, `ROBOTS`, the value of its `X-Robots-Tag` header (default `all`).

## Deployment

Nagare runs as two containers per environment: `api` (built from `api/Dockerfile`) and `web` (built from `web/Dockerfile`, static files served by Caddy on port 8080). They share one domain behind a reverse proxy that routes `/v1` and `/health` to the API and everything else to the site.

- The API keeps users and sessions in one SQLite file, so it needs a persistent volume at `/app/data` and a single replica.
- Set `TRUST_PROXY=true` behind one reverse proxy so rate limits see the real client IP, and leave `CORS_ORIGINS` empty.
- The API image runs as the unprivileged `bun` user. `api/compose.yaml` also makes the filesystem read-only and drops all capabilities.

[docs/DEPLOY.md](docs/DEPLOY.md) walks through a full deployment on Dokploy, including DNS, environment, volumes, automatic deploys, rollback and a smoke test.

## Testing and quality gates

Run the gate in every folder you change:

```sh
bun run check
```

It runs `tsc --noEmit` in strict mode, Biome and the tests. CI runs both gates on every pull request and every push to `main`; the API fails below 100% line and function coverage.

CI also builds both Docker images and starts them. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Writing a provider

A provider turns one content source into the normalized model through three files: a tolerant parser of the source's shape, a pure adapter and an I/O gateway behind its own request limiter. It reports `not-found`, `unavailable` or `failed` as values, and the API handles failover, caching and the video proxy. [docs/PROVIDERS.md](docs/PROVIDERS.md) is the step-by-step guide.

## Known limits

- The API runs as one process. The cache, rate limit and circuit breaker live in memory, and SQLite is a local file.
- Providers have no shared identity: the same title on two providers is two ids.
- A movie has no seasons and no episode list: the site opens it straight in the player, without previous or next.
- Only the `demo` provider ships, so with it down and an empty cache the API answers 503 until you add a second provider.
- Page metadata is set on the client, so crawlers that do not run JavaScript see only `index.html`.
- Sign-in does not persist on Safari over plain HTTP, because the refresh cookie is `Secure`.
- Accounts store nothing yet: sign-in gives no extra feature, and all user data stays on the device.
- Fullscreen, Picture-in-Picture, touch gestures and screen-reader output have not been verified in a real browser session.

The complete lists are in [api/docs/ARCHITECTURE.md](api/docs/ARCHITECTURE.md#known-limits) and [web/README.md](web/README.md#known-gaps).

## Responsible use

Nagare hosts no content, and the repository ships no provider for any third-party site. Operators are responsible for the sources they connect and for complying with the laws and terms that apply to them.

## Contributing, security and license

- [CONTRIBUTING.md](CONTRIBUTING.md) covers running the projects, the gate and the writing rules.
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) sets the standard for behavior in issues and pull requests.
- [SECURITY.md](SECURITY.md) explains how to report a vulnerability privately.
- Nagare is released under the [MIT License](LICENSE).
