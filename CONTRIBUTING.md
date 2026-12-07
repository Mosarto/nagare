# Contributing

The repository has two projects: `api/` (Bun and Elysia) and `web/` (Vite and React). Each has its own
`package.json` and lockfile. Bun 1.4.4 or newer runs and tests both projects. Docker is needed only for the images.

## Run

```sh
cd api && bun install && JWT_SECRET=<32 or more random characters> bun run dev
cd web && bun install && bun run dev
```

In PowerShell, set the secret first:

```powershell
cd api; bun install
$env:JWT_SECRET = bun -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"; bun run dev
```

The API listens on <http://localhost:3000> and the site on <http://localhost:5173>. The site proxies
`/v1` and `/health` to the API, so the browser only calls its own origin. The variables are listed in
`api/.env.example`. The API starts with the built-in `demo` provider, so the site works straight away; see
[docs/PROVIDERS.md](docs/PROVIDERS.md) to write a provider for your own source.

## Gate

Run this in every folder you changed. A pull request does not merge while it fails:

```sh
bun run check
```

In `api/` it runs the type check, Biome and the tests with 100% line and function coverage. In `web/` it
runs the type check, Biome and the tests. CI runs the same command and builds both Docker images.

## Writing rules

- Code, tests, documents and commit messages are in English. The interface text is Brazilian Portuguese.
- No comments in source code. Names, types and tests carry the intent. Only tool directives such as
  `// biome-ignore` are allowed.
- The reason behind a design choice goes in `docs/ARCHITECTURE.md` of the project it belongs to.
- Documents use short declarative sentences: what the thing does, then why.

## Pull requests

A provider only belongs in a pull request if it serves content the operator has the right to use; the
repository ships none for third-party sites, and a provider for one is not accepted.

Keep a pull request to one change. Say what changed and why, and update the README and
`.env.example` when a variable, a port or a route changes.
