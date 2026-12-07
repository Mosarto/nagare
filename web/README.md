# Nagare web

Anime streaming site: Bun, Vite, React 19, TypeScript, TanStack Router and Query, Tailwind 4, Biome.
A client-side SPA that runs on the same origin as the Nagare API (`../api`).

## Commands

| Command | What it does |
|---|---|
| `bun install` | Install the dependencies |
| `bun run dev` | Vite on <http://localhost:5173>, proxying `/v1` and `/health` to the API on `localhost:3000` |
| `bun run build` | Production build in `dist/` |
| `bun run preview` | Serve `dist/` on port 4173 with the same proxy |
| `bun run typecheck` | `tsc --noEmit`, strict |
| `bun run lint` | Biome (lint and format) over `src` and `tests` |
| `bun run test` | `bun test` |
| `bun run check` | typecheck, lint and tests: the gate before any delivery |

Start the API first (`cd ../api && bun run dev`). It serves the built-in `demo` provider, so the site works with no other setup. The `iframe` players of the demo open `public/demo-player.html`, a static placeholder page, so the Caddyfile allows framing by the same origin (`frame-src 'self' https:`, `frame-ancestors 'self'`). See [../docs/PROVIDERS.md](../docs/PROVIDERS.md) to connect a real source. The browser only ever calls relative URLs on its own
origin; there is no CORS handling and no absolute API URL in the code.

## Notes

- Content is public. Login is optional and only belongs to what is stored for a user later.
- The access token lives in memory. The refresh token is an `httpOnly` cookie scoped to `/v1/auth`, set by
  the API. The cookie is `Secure`: Chrome and Firefox accept it on `http://localhost`, Safari does not, so
  sign-in does not persist there in local development.
- Watch progress, history, favorites and the primary color live on the device (`localStorage`). The
  catalog cache of TanStack Query is persisted in IndexedDB. No token is ever stored.
- Rate limits are 120 requests a minute per IP for the API and 10 a minute for login and sign-up. The
  site prefetches only a title the pointer rests on (200 ms, ten a minute) and does not retry client errors.

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before changing code and [docs/DESIGN.md](docs/DESIGN.md)
before changing the interface.

## Screens

| Route | What it is |
|---|---|
| `/` | Hero carousel (name, genres and synopsis come from one title lookup per slide, dwell 8 s, paused on hover, focus and the pause button), "Continuar assistindo", "Minha lista" (from the device) and the API's sections; a section whose title carries a ranking ("Em alta") renders as a numbered row |
| `/busca?q=` | Search (2 to 100 characters, validated before any request) |
| `/animes`, `/filmes` | Paginated catalog, 40 per page |
| `/categoria/$slug` | Paginated category |
| `/titulo/$id?temporada=&faixa=` | Title page: synopsis, genres, episodes by season and range of 50, "Ir para o episódio" field (series with 13 or more episodes), favorite. `temporada` and `faixa` are validated in the router (positive integers) and restore the season and range on reload |
| `/assistir/$id` | Player (document-level keyboard shortcuts, Media Session, theater mode, up-next and end cards, "Retomando de ..." toast), previous and next, episode panel. A deep link without router state finds its series through the device history or the series resolver (`controllers/series-resolver.ts`, cached in `seriesMap`) |
| `/entrar`, `/criar-conta` | Sign-in and sign-up; login is optional and gives no extra content today |
| `/configuracoes` | Primary color, motion, account, playback defaults, and what is stored on the device: each part can be cleared, and everything except the session can be exported to and imported from a JSON file |
| `/minha-lista?ordem=az` | Favorites, newest first or A to Z, with remove and undo |
| `/historico` | Watch history grouped by day, with time left, "Concluído", per-row and per-day removal and a confirmed "Limpar histórico" |
| `/generos` | Genre hub (tiles from `logic/genres`: the slugs the demo provider serves, so edit that list to match the categories of your own provider), the "Surpreenda-me" random pick and the link to each `/categoria/$slug` |

Library components live in `src/interface/components/library` (confirmed clear, remove button, genre tile, surprise button, empty state, focus helper). There is one toast host: an undo is `useToast()(text, { label: 'Desfazer', onClick })`, shown for 8 s. The timer pauses on hover and while focus is inside the toast; F6 moves focus to the newest action (the live region announces "Tecle F6 para ir a Desfazer"), Escape dismisses, and focus goes back to where it was.

Keyboard: `?` opens the shortcuts sheet, `/` focuses the search, `g` then `h`, `a` or `f` goes to the home,
animes or filmes (the `g` chords are off on the watch page, where `F` is fullscreen, and the sheet says so). All of them, `/` included, obey the single-key switch in Configurações; the sheet stays reachable from a "Ver atalhos" button there and an "Atalhos de teclado" button in the footer, and lists F6 (go to the toast action). Moving between pages moves focus to the page heading and announces it.

Fonts are self-hosted in `public/fonts` (SIL Open Font License, see `LICENSE.txt` there): Big Shoulders Display for the uppercase stamp titles and Figtree for text and numerals, variable woff2, latin and latin-ext only, 95 KB in total. The two latin files are preloaded in `index.html`. See `docs/DESIGN.md`, Type.

API text is normalized in one place, `src/models/text.ts`, used by the adapters: the "(Dublado)" suffix becomes an `audio` field (chip DUB or LEG on cards and search suggestions), section titles lose shouting and gain `ranking` and `format`, episode titles are parsed into `{ series, season, number }`, genre names get accents.

Text shown to people is Brazilian Portuguese; code, docs and commit messages are English. The source has no
comments: `docs/ARCHITECTURE.md` holds the reasons.

## Conventions

- Layers and imports are enforced by `tests/architecture.test.ts` (core, shell, no `enum`, no comments).
- The interface only calls controllers (through hooks); expected failures are `Either` values.
- Every request is a relative URL to the same origin. Ids are opaque (`provider:key`); nothing builds or
  parses one.
- No dependency is added without a reason; Biome formats and lints (`bun run lint`).

## Authentication

Content never needs a token. Sign-in keeps the access token in memory only; the refresh token is an
`httpOnly` cookie. The site refreshes once on load (only when the device remembers a past sign-in), renews
60 s before expiry, shares one refresh across tabs through a Web Lock, aborts a refresh that takes more than
15 s, and signs the other tabs out when one tab signs out (a `BroadcastChannel` message without a token).

## On the device

`localStorage`: `nagare:tracking` (progress, history up to 200, favorites), `nagare:primaryColor`,
`nagare:signedInHint`, `nagare:meshPaused`, `nagare:playerName`, `nagare:playerPrefs` (volume, speed,
theater, autoplay-next), `nagare:recentSearches`, `nagare:seriesMap` (episode series name to series id, at most 80, a cache). IndexedDB: the catalog query cache
(24 hours; never the player or the session). Nothing is sent to a server.

Settings, "Dados neste dispositivo", clears history (progress and "Continuar assistindo" dismissals included), favorites, recent searches, player preferences and, as "cache", the query cache and `seriesMap`; the color, motion switch and player name stay. It exports `nagare:tracking` (with its `dismissed` marks), `nagare:playerPrefs`, `nagare:playerName`,
`nagare:primaryColor` and `nagare:meshPaused` as `nagare-dados-YYYY-MM-DD.json` (`{ app, version, exportedAt,
... }`). It never includes the sign-in hint, tokens, recent searches or the caches. Import validates the shape through the
same tolerant readers the app uses, shows what will be replaced (history, favorites, preferences, color), and
replaces only after a confirmation; it never merges.

## Known gaps

- Offline: the cache name hashes the asset list, the worker template and the bytes of `offline.html` and the two fonts, so a changed unhashed file replaces the old copy; `main.tsx` reloads once (guarded by a 30 s `sessionStorage` stamp) on `vite:preloadError` for tabs left open across a deploy. A production build registers `/sw.js`, which precaches the built assets and `offline.html` ("Você está offline") and answers navigations network-first with that page as the only offline fallback. It never touches `/v1/*`, `/health`, the HTML or any API response, so a stale shell cannot be served; the app itself still needs the network. It is registered in production builds only and was exercised through the build output, not in an installed PWA. There is no install prompt.
- Titles keep the spelling the provider sends; only section and genre labels are re-accented.
- Single-key shortcuts can be turned off in Configurações (WCAG 2.1.4); they are not remappable. The preference travels in the device export.
- A blank title is `null` after `usableName` (`models/text.ts`, applied in `adapters/catalog.ts`); a search hit is then named "Título" and the interface falls back to the router `seriesName`, the preview name, the device history or favorites, then "Título".
- Not yet verified in a real browser: fullscreen, Picture-in-Picture, touch gestures, screen-reader output, the service worker and PWA install, iframe players end to end, live 429/503/offline states, Firefox and Safari, forced colors, and Media Session on a phone. The session lifecycle and cross-tab sign-out are covered by unit tests only.
- There is no end-to-end browser test suite.
- Page meta (title, description, theme-color, Open Graph) is set on the client; crawlers that do not run
  JavaScript only see `index.html`, whose `og:image` is a relative URL. The app icon is not a maskable icon.
- Genres on the title page are not links: the API gives names without a slug.
- There is no password recovery: the API has no such endpoint, and the sign-in screen says so.
- Export and import move the device's data by file only; there is no sync and no merge, and import replaces
  history, favorites, player preferences and color as a whole.
- On viewports at most 520px tall (landscape phones, 200% zoom) the navigation dock and the top bar are not
  sticky, so they scroll away instead of covering a third of the screen.
- Safari: the `Secure` refresh cookie is not stored over plain HTTP; `MeshText` needs `background-attachment:
  fixed`, which iOS Safari ignores; before 16.4 there is no `OffscreenCanvas`, so windows keep their CSS
  gradient.
- Sign-up validates the email with a simple pattern; the API's own format check is stricter and can answer
  400, which the form reports as a problem with the data.
- The title page lists every episode of a series in ranges of 50; very long series (400+) are heavy but
  not virtualized.
