# Deploying on Dokploy

Nagare runs as two Dokploy applications per environment: `api` and `web`. Both are built from this
repository by Dokploy and share one domain. Traefik, which Dokploy manages, sends the path prefixes `/v1/`
and `/health/` to the API and every other path to the web container. The browser only calls relative URLs,
so there is no cross-origin traffic.

| | Production | Staging |
|---|---|---|
| Domain | `nagare.example.com` | `nagare-staging.example.com` |
| Branch | `main` | `staging` |
| Applications | `nagare-api-production`, `nagare-web-production` | `nagare-api-staging`, `nagare-web-staging` |

Do every step once per environment. Create one Dokploy project per environment and put its two applications
inside it. Dokploy facts below come from the Dokploy documentation at docs.dokploy.com; a statement marked
"not confirmed" is not in that documentation and you should check it on your own server. The documentation
does not state which Dokploy version it describes, so this guide does not either.

## 1. DNS

At your DNS provider, create two A records that point to the public IPv4 address of the server:

| Type | Name | Value | TTL |
|---|---|---|---|
| A | `nagare` | server IPv4 | 300 |
| A | `nagare-staging` | server IPv4 | 300 |

Add matching AAAA records only if the server has a public IPv6 address and Dokploy listens on it. Wait until
`dig +short nagare.example.com` returns the server address before you enable HTTPS: Let's Encrypt validates
the domain over HTTP on port 80, so ports 80 and 443 must be open.

## 2. API application

Create an application in the project, name it `nagare-api-<environment>`, and set:

| Field | Value |
|---|---|
| Provider | GitHub (this repository) |
| Branch | `main` for production, `staging` for staging |
| Build path | `/` |
| Build type | Dockerfile |
| Docker file | `api/Dockerfile` |
| Docker context path | `api` |
| Docker build stage | empty |

### Environment

Open the **Environment** tab and paste the variables of your environment. The names are exactly what
`api/src/config.ts` reads. A variable that is not listed keeps its default, and the Dockerfile already sets
`HOST=0.0.0.0`, `PORT=3000` and `DB_PATH=/app/data/nagare.sqlite`.

| Variable | Production | Staging | Notes |
|---|---|---|---|
| `JWT_SECRET` | 32 or more random characters, different per environment | 32 or more random characters, different per environment | Required. The API refuses to start with fewer than 32 characters. Generate it with `bun -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` and never commit it |
| `TRUST_PROXY` | `true` | `true` | Traefik appends the client IP to `X-Forwarded-For`, and the API takes the last entry. Do not put another proxy or CDN in front of Traefik without changing this. Without it every user shares the proxy IP and one rate limit bucket |
| `CORS_ORIGINS` | empty | empty | Leave it unset. See below |
| `DOCS_ENABLED` | `false` | `true` or `false` | Turns the interactive docs off in production |
| `PROVIDERS` | `demo` | `demo` | Enabled providers, in order of preference. `demo` is the built-in sample catalog and is the default; add your own provider after writing it (see `docs/PROVIDERS.md`) |
| `VIDEO_HOSTS` | empty | empty | Allowlist of domains the video proxy may fetch from. Set it to the video hosts of any provider you add that returns direct video |
| `RATE_LIMIT_API` | `120/60` | `120/60` | `<requests>/<seconds>` per IP |
| `RATE_LIMIT_AUTH` | `10/60` | `10/60` | Login and sign-up |
| `RATE_LIMIT_STREAM` | `600/60` | `600/60` | Video proxy |
| `RATE_LIMIT_USER` | `240/60` | `240/60` | Routes of a signed-in user |
| `JWT_ISSUER` | `nagare-api` | `nagare-api` | Optional, this is the default |
| `JWT_ACCESS_TTL_SEC` | `900` | `900` | Optional, this is the default |
| `JWT_REFRESH_TTL_SEC` | `2592000` | `2592000` | Optional, this is the default |
| `JWT_STREAM_TTL_SEC` | `21600` | `21600` | Optional, this is the default |

The upstream and cache tuning variables (`UPSTREAM_*`, `CACHE_MAX_ENTRIES`) keep their defaults. Their values
are in `api/README.md`. The `demo` provider needs no other variable; how to add a provider is in `docs/PROVIDERS.md`.

`CORS_ORIGINS` stays empty because the site and the API share one origin. The browser never sends a
cross-origin request to the API, so there is nothing to allow. Setting it would only let another site call
the API from a browser. The refresh cookie is `httpOnly`, `Secure` and scoped to `/v1/auth`, so the API and
the site must stay on the same domain.

### Persistent volume

The API keeps users and sessions in one SQLite file. Without a volume, every deploy erases it.

1. Open **Advanced**, then **Volumes**, then **Add Volume Mount**.
2. Type **Volume**, name `nagare-api-data-<environment>`, mount path `/app/data`.
3. Use a separate volume per environment.

Use a named volume and not a bind mount, because the image gives `/app/data` to the unprivileged `bun` user
and a named volume inherits that ownership. The volume must live on one node: SQLite does not support
writers on separate machines, so this setup requires a single-node Dokploy server.

### Domains

Open the **Domains** tab. Dokploy's domain form has these fields: **Host**, **Path**, **Internal Path**,
**Strip Path**, **Container Port**, **HTTPS** and **Certificate**. Add two entries:

| Host | Path | Internal Path | Strip Path | Container Port | HTTPS | Certificate |
|---|---|---|---|---|---|---|
| `nagare.example.com` (staging: `nagare-staging.example.com`) | `/v1/` | `/` | off | `3000` | on | Let's Encrypt |
| the same host | `/health/` | `/` | off | `3000` | on | Let's Encrypt |

Per the Dokploy documentation, **Strip Path** removes the Path from the request before it reaches the
container, and **Internal Path** adds a prefix to the path the container receives. With Strip Path off and
Internal Path `/`, the API receives `/v1/...` and `/health/...` unchanged, which is what it serves. If the
domain form rejects an Internal Path of `/`, leave the field at its default. The trailing slash in the Path
is deliberate, so a path such as `/v1evil` never reaches the API. That Dokploy accepts a Path with a trailing
slash and turns it into a prefix rule is not confirmed in its documentation: check with `curl` in the smoke
test below.

Dokploy generates the Traefik rules from these entries. How Traefik ranks the API rules against the
catch-all of the web application is not described in the Dokploy documentation (not confirmed): Traefik's
default is that a longer rule wins, and the smoke test checks the result.

### Zero downtime and rollback

Dokploy applications run as Docker Swarm services. The Dokploy documentation (Applications, Zero Downtime
and Rollbacks) describes two fields under **Advanced**, **Cluster Settings**, **Swarm Settings**:

- **Health Check**: Swarm only switches traffic to a new container when this check passes. The
  documentation example uses `curl`, which the API image does not have, so use Bun:

```json
{
  "Test": [
    "CMD",
    "bun",
    "-e",
    "fetch('http://127.0.0.1:3000/health/live').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"
  ],
  "Interval": 30000000000,
  "Timeout": 10000000000,
  "StartPeriod": 30000000000,
  "Retries": 3
}
```

- **Update Config**: starts the new container before it stops the old one and rolls back when the new one
  never becomes healthy.

```json
{
  "Parallelism": 1,
  "Delay": 10000000000,
  "FailureAction": "rollback",
  "Order": "start-first"
}
```

The durations are in nanoseconds, as in the documentation examples. The `HEALTHCHECK` in `api/Dockerfile`
probes the same URL, but whether Dokploy's Swarm service uses the image check when the Health Check field is
empty is not confirmed in the documentation, so set the field.

With `start-first`, two API containers use the SQLite volume for a few seconds during a deploy. SQLite runs
in WAL mode on the same volume, which is safe only when both containers are on the same node.

Press **Deploy**.

## 3. Web application

Create a second application, `nagare-web-<environment>`, in the same project:

| Field | Value |
|---|---|
| Provider | GitHub (this repository) |
| Branch | `main` for production, `staging` for staging |
| Build path | `/` |
| Build type | Dockerfile |
| Docker file | `web/Dockerfile` |
| Docker context path | `.` |
| Docker build stage | empty |

The context is the repository root because the build copies `api/src/contract/out` for the shared types.

The web application has no volume and no build arguments. It has one optional runtime variable, `ROBOTS`,
the value of the `X-Robots-Tag` header. It defaults to `all`. On staging set it in the **Environment** tab:

```text
ROBOTS=noindex, nofollow
```

Domain, one entry:

| Host | Path | Internal Path | Strip Path | Container Port | HTTPS | Certificate |
|---|---|---|---|---|---|---|
| the same host as the API | `/` | `/` | off | `8080` | on | Let's Encrypt |

Set the same Health Check and Update Config as for the API, with this test command for the web container:

```json
{
  "Test": ["CMD", "wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/healthz"],
  "Interval": 30000000000,
  "Timeout": 10000000000,
  "StartPeriod": 30000000000,
  "Retries": 3
}
```

Press **Deploy**. The image serves the site with Caddy as an unprivileged user on port 8080, with
compression, long caching for `/assets/`, a week of caching for `/fonts/`, `no-cache` for `index.html`,
`sw.js` and `site.webmanifest`, a Content-Security-Policy and HSTS. A missing file with an extension returns
`404` and every other unknown path returns the single-page app. `/healthz` is the container healthcheck.

## 4. Automatic deploys

In each application open **General** and enable **Autodeploy**, or add the webhook URL that Dokploy shows
to the GitHub repository (**Settings**, **Webhooks**, content type `application/json`, event `push`). A push
to `staging` deploys staging and a push to `main` deploys production.

## 5. Releases and rollback

- A change to the API contract must stay backward compatible for one release: the old site must keep working
  against the new API and the new site against the old API. Remove the old shape in a later release.
- Roll back from the application's **Deployments** tab, using **Rollback** on a previous successful
  deployment. Enable rollbacks first in **Advanced**, **Rollbacks**, so Dokploy keeps the earlier images.
  If rollbacks are off, revert the commit on the branch and push: Autodeploy rebuilds it.
- A rollback is safe only across releases without contract changes. A rollback of the API does not touch
  the SQLite volume, so take a backup before a release that changes the schema.

## 6. Backups

Copy the database with `VACUUM INTO`, which gives a consistent file while the API runs in WAL mode. Do not
copy `nagare.sqlite` with `cp`.

```sh
docker exec "$(docker ps -q -f name=nagare-api-production)" bun -e \
  "import { Database } from 'bun:sqlite'; const f = '/app/data/backup-' + Date.now() + '.sqlite'; new Database('/app/data/nagare.sqlite').run(\"VACUUM INTO '\" + f + \"'\"); console.log(f)"
```

Copy the file it prints off the server (for example with `scp` or `rclone`) and delete the copy on the
server. Run this daily from cron or a Dokploy schedule, and keep at least a week of copies. A backup that
stays on the server is lost with it.

## 7. Smoke test

Bash:

```sh
HOST=nagare.example.com

curl -sI https://$HOST/ | head -n 1
curl -s -o /dev/null -w "%{http_code} %{content_type}\n" https://$HOST/animes
curl -sI https://$HOST/assets/does-not-exist.js | head -n 1
curl -sI https://$HOST/ | grep -i -E "content-security-policy|strict-transport-security|x-content-type-options|x-frame-options|referrer-policy|x-robots-tag|cache-control"
curl -sI https://$HOST/sw.js | grep -i cache-control
curl -s https://$HOST/health/live
curl -s https://$HOST/health/ready
curl -s -o /dev/null -w "%{http_code}\n" "https://$HOST/v1/home"
curl -sI https://$HOST/demo-player.html | grep -i -E "^HTTP/|x-frame-options|content-security-policy"
curl -s -o /dev/null -w "%{http_code} %{content_type}\n" https://$HOST/v1evil
curl -sI http://$HOST/ | head -n 1
```

PowerShell:

```powershell
$Domain = "nagare.example.com"

curl.exe -sI "https://$Domain/" | Select-Object -First 1
curl.exe -s -o NUL -w "%{http_code} %{content_type}\n" "https://$Domain/animes"
curl.exe -sI "https://$Domain/assets/does-not-exist.js" | Select-Object -First 1
curl.exe -sI "https://$Domain/" | Select-String -Pattern "content-security-policy|strict-transport-security|x-content-type-options|x-frame-options|referrer-policy|x-robots-tag|cache-control"
curl.exe -sI "https://$Domain/sw.js" | Select-String -Pattern "cache-control"
curl.exe -s "https://$Domain/health/live"
curl.exe -s "https://$Domain/health/ready"
curl.exe -s -o NUL -w "%{http_code}\n" "https://$Domain/v1/home"
curl.exe -sI "https://$Domain/demo-player.html" | Select-String -Pattern "HTTP/|x-frame-options|content-security-policy"
curl.exe -s -o NUL -w "%{http_code} %{content_type}\n" "https://$Domain/v1evil"
curl.exe -sI "http://$Domain/" | Select-Object -First 1
```

| Check | Expected |
|---|---|
| `/` | `200` |
| `/animes` | `200` and `text/html` (single-page app fallback) |
| `/assets/does-not-exist.js` | `404` |
| Headers on `/` | CSP, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: no-referrer`, `Cache-Control: no-cache`; `X-Robots-Tag: noindex, nofollow` on staging |
| `/sw.js` | `Cache-Control: no-cache` |
| `/health/live` | `200` from the API |
| `/health/ready` | `200` with the provider status |
| `/v1/home` | `200` with JSON |
| `/demo-player.html` | `200`, with `X-Frame-Options: SAMEORIGIN` and a CSP that has `frame-ancestors 'self'` |
| `/v1evil` | served by the web container (`text/html`), not by the API |
| `http://` | redirect to `https://` |

To confirm that the API sees the real client IP, call `/v1/home` once and read the API logs in Dokploy: the
`ip` field of that request is your public IP, not a private address.

Open the site in a browser, play an episode, and check the console for Content-Security-Policy errors. With the `demo` provider the player is a placeholder page served by the web container (`/demo-player.html`), which is why the Content-Security-Policy allows framing by the same origin (`frame-src 'self' https:`, `frame-ancestors 'self'`).

Stream tokens travel in the `?t=` query string of `/v1/stream/` URLs. Keep Traefik access logs off, or
configured to drop query strings, so the tokens never reach a log file.
