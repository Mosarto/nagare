# Architecture

The site follows the same Capsule Architecture as the API: a pure core surrounded by a shell that does the
I/O. The source has no comments, so this file holds the reasons. `tests/architecture.test.ts` enforces the
matrix below, the purity of the core, the ban on `enum` and the ban on comments (tool directives such as
`biome-ignore` are allowed). It also feeds the checker one sample of each violation, so a checker that
stopped working would fail the suite.

## Layers

```text
src/
  models/         CORE    domain types, constants and the ports (interfaces the core needs)
  logic/          CORE    pure, synchronous functions: rules and decisions
  controllers/    CORE    use cases: (input, components) => value or Either
  contract/       SHELL   shapes at the boundary
    in/                   what the API returns: types re-exported from ../api, plus a tolerant parser
    out/                  what the site sends
  adapters/       SHELL   pure translation between contract and model, named `aToB`
  gateways/       SHELL   OUTBOUND
    http-client/          the real API over relative `fetch`
    storage/              the device: localStorage, the IndexedDB query cache and the cross-tab sign-out signal
  interface/      SHELL   INBOUND: React (routes, screens, components, hooks, mesh)
  components.ts           composition root: declares `Components` and builds the gateways
  main.tsx                boot: build components, apply the primary color, render
```

| Layer | May import |
|---|---|
| `models` | `models` |
| `logic` | `models`, `logic` |
| `controllers` | `models`, `logic`, the `Components` type |
| `contract` | `contract`, libraries |
| `adapters` | `contract`, `models`, `adapters` |
| `gateways` | `models`, `adapters`, `contract`, `gateways`, libraries |
| `interface` | `controllers`, `models`, `gateways`, `interface`, libraries, the `Components` type |
| root | everything except `logic`, `adapters` and `contract` |

What the layers buy:

- **The interface only calls controllers.** It never imports `logic` or `adapters`. A rule such as "the
  first episode of a title" lives in `logic/title.ts` and reaches a screen through `controllers/title.ts`.
  Purely visual helpers (clock formatting, page parsing) live in `interface/lib`.
- **Controllers know no HTTP, no storage and no React.** They use the ports in `models/ports.ts`
  (`ContentGateway`, `AuthGateway`, `StorageGateway`, `SignOutSignal`, `Clock`) through `Pick<Components, ...>`. Tests pass
  fake gateways.
- **An expected failure is a value.** Controllers and gateways return `Either<V, Failure>`. `Failure` has a
  `kind` (not-found, rate-limited, unavailable, offline, unauthorized, conflict, invalid, unknown), the
  status, the `detail`, `retryAfterSec` and the `requestId`. Exceptions are for bugs. The hooks turn a
  failure into a `FailureError` only because TanStack Query needs a thrown value to fill `error`.
- **Only `contract/in` names the API.** It re-exports the response types with `export type ... from
  '@api/...'`; `@api/*` is a `tsconfig` path to `../api/src/contract/out/*`. Those files import nothing,
  so no dependency of the API is pulled in, nothing is copied, and the types follow the API on the next
  typecheck. Vite never sees these imports because they are type-only.
- **Text normalization lives in `models/text.ts`.** Audio suffixes, section titles (`ranking`, `format`), episode titles (`EpisodeRef`), genre labels and `isEpisodeArt` are pure functions used by the adapters and, through `controllers/text.ts`, by the interface. They assume nothing about one provider: a provider that sends no audio suffix, no ranking and no episode pattern gets the text as it is.
- **Site vocabulary ends in the adapters.** `contractToHome` joins slides with cards and gives every card
  a `shape` (`poster` or `wide`); see "What the contract does not say".
- **The composition root is the only place that builds a gateway.** Swapping the real gateway for another
  one is a change in `components.ts`.

## Same origin

The site and the API share an origin. In development Vite proxies `/v1` and `/health` to
`http://localhost:3000`; in production a reverse proxy does the same. Every request is a relative URL.
This is required, not a convenience:

- The refresh token is an `httpOnly`, `Secure`, `SameSite=Strict` cookie scoped to `/v1/auth`, and the API
  sends no CORS headers.
- `POST /v1/auth/refresh` and `/logout` answer 403 unless `Sec-Fetch-Site` is `same-origin`.

No request sets `cache`, adds a cache-busting parameter or sends `no-store`: catalog responses are
`private` with an `ETag`, and the browser cache does the work.

## Authentication

- Login is optional. Content never needs a token.
- The access token lives in a closure inside `gateways/http-client/auth.ts`. It never reaches a controller,
  a hook, a component, storage or the query cache.
- All refresh handling is in `gateways/http-client/refresh.ts`. The API returns no refresh token in a body;
  if that ever changes, only this file changes.
- **One refresh per tab at a time.** The refresher keeps one in-flight promise, so React StrictMode's
  double effect and two callers share one request. **One refresh across tabs at a time.** The request runs
  inside `navigator.locks.request('nagare-auth-refresh', ...)`, so two tabs queue; the second one sends the
  cookie the first one rotated. Two refreshes with the same cookie look like token reuse and end the
  session, which is why this is tested (`tests/gateways/http-client/auth.test.ts`,
  `tests/controllers/restore-once.test.ts`). Without the Web Locks API the in-tab sharing still holds.
- **One refresh on load.** `restoreSession` refreshes once to learn whether the visitor is signed in. A
  401 means anonymous, not an error. To avoid a 401 on every first visit, the device keeps a non-secret
  `signedInHint` flag; without it no request is sent. The flag is not a token.
- `me()` refreshes at most once when a request answers 401. Content requests never refresh.
- **Silent renewal.** The gateway keeps `expiresAt` (grant time plus `expiresIn`); `SessionKeeper` in the shell
  schedules `renewSession` 60 s before it and on the tab becoming visible, and retries after 30 s on a
  network failure. A refresh that finishes after logout is discarded.
- **The refresh request has a 15 s timeout** (`AbortSignal.timeout`). A request that never answers would hold
  the Web Lock for good and block every other tab; an aborted one becomes an `offline` failure, the lock is
  released and the session is kept (only a 401 drops it).
- **Sign-out reaches every tab.** `logoutUser` announces on a `BroadcastChannel` (`nagare-session`) through
  `SignOutSignal`. The message carries no token, only the word `signed-out`. Other tabs call `auth.drop()`
  (forgets the in-memory token and bumps the generation, with no request), remove the sign-in hint and clear
  the session and account queries (`useRemoteSignOut`, mounted once in the shell). Sign-in in one tab is not
  broadcast; another tab learns on its next load or refresh. Without `BroadcastChannel` the signal is a no-op.
- Sign-in and sign-up are validated in `logic/credentials.ts` before any request, because login and
  sign-up share a 10 per minute limit per IP.

## Data on the device

| What | Where | Why |
|---|---|---|
| Progress, history (200), favorites | `localStorage`, key `nagare:tracking`, behind `StorageGateway` | small, synchronous, needed at first render |
| Primary color | `localStorage`, key `nagare:primaryColor` | read before the first paint |
| Sign-in hint | `localStorage`, key `nagare:signedInHint` | see Authentication |
| Series map (cache) | `localStorage`, key `nagare:seriesMap` | episode series name to series id (at most 80), written by the series resolver; cleared with the catalog cache, never exported |
| Last player name | `localStorage`, key `nagare:playerName` | the watch screen opens with the player the person used last |
| Motion paused | `localStorage`, key `nagare:meshPaused` | the settings switch that freezes the mesh |
| Player preferences | `localStorage`, key `nagare:playerPrefs` | volume, muted, speed, theater mode and autoplay-next; edited in the player and in Settings, "Reprodução" |
| Recent searches | `localStorage`, key `nagare:recentSearches` | the search combobox suggestions (at most `RECENT_MAX`); cleared in Settings |
| Device export | a downloaded file | `controllers/device-data.ts` builds and reads it; see below |
| Query cache | IndexedDB (`idb-keyval`) through the official async persister | catalog responses are large; IndexedDB does not block the main thread like `localStorage` does |

Each history and favorite entry is a `MediaRef`: id, title, subtitle, image and `seriesId`. The watch screen
stores the series id with the progress so that a deep link to an episode can recover its series from the
device (`rememberedSeries`). Entries written before `seriesId` existed have no such field and read as
`null`; nothing is migrated. Settings ("Dados neste dispositivo") can clear history (progress and the "Continuar assistindo" `dismissed` marks go with it), favorites, the
catalog cache (the query cache, the `['series-of']` queries and `seriesMap`), the recent searches and the player preferences (`controllers/device-data.ts`; the
recent-searches hook broadcasts `nagare:recent-searches-cleared` so open suggestion lists can refresh). The
color, the motion switch and the player name are small preferences and stay.

**Export and import** (`logic/device-data.ts`, `controllers/device-data.ts`, `hooks/device-data.ts`, UI in
`screens/settings/transfer-data.tsx`). The file is `{ app: 'nagare', version: 1, exportedAt, tracking (with `dismissed`),
playerPrefs, playerName, primaryColor, meshPaused }`; a value the device never stored is `null`, so a round
trip adds no key. `parseSnapshot` is pure: it refuses text over 5,000,000 characters, bad JSON, another `app`,
a newer `version` and a file with none of the keys, and passes the rest through `normalizeTracking`,
`sanitizePrefs` and `normalizeHex`, so damaged parts are repaired or dropped. The sign-in hint, tokens and
recent searches and the caches (`seriesMap`, the query cache) are never exported or imported. `planDeviceImport` returns the snapshot with a summary
(counts now and after) for the confirmation; `applyDeviceImport` writes tracking, player preferences and
player name (removing a stored key when the file has `null`), and the Settings screen applies the color and
the motion switch through `ThemeProvider`, so storage and the live theme agree. File names use a pure
civil-date function because `logic` may not read the clock; the controller passes the time-zone offset so the day is the local one, and the import preview also lists the single-key shortcuts switch.

The API has no tracking endpoints, so none is called. `StorageGateway` is synchronous and returns the whole
value; a remote sync would wrap it (read locally, write locally, push in the background) and be built in
`components.ts`. The `createSyncStoragePersister` of TanStack Query is deprecated, which is the other reason
for the async one.

Only queries whose key starts with `content` are persisted. The player query (`player`, which holds a
stream token in the URL) and the session are never dehydrated, so no token reaches IndexedDB. The cache
lives 24 hours and a `buster` string (`CACHE_VERSION` in `app.tsx`) invalidates it when the shape of a model changes; it was bumped when section titles began to be normalized.

## Query policy

Set in `interface/query-client.ts`. The API is rate-protected (120 requests a minute per IP) and sits in
front of an origin that blocks abusive clients.

- No router preload and no refetch on window focus. The only prefetch is the **intent prefetch** of a
  title from a poster card (`hooks/prefetch.ts`): mouse or pen only, after 200 ms of dwell (or keyboard
  `:focus-visible`), skipped under Save-Data, when the data is fresh or already loading. The pure limiter in
  `logic/prefetch.ts` allows one in flight and ten a minute, and a 429 or 503 pauses it for the
  `Retry-After` (60 s by default). The card also passes `state.preview` (id, name, subtitle, image) so the
  title page paints its hero before the data arrives.
- `staleTime` 60 s for listings (the API's `max-age`), 5 min for titles, forever for the session. The
  player query has `staleTime: 0` and `gcTime: 0`: stream tokens expire.
- No retry on a client error. One retry on `unavailable` (502, 503, 504), after the `Retry-After` of the
  failure (5 s when absent, at most 30 s).
- `networkMode: 'offlineFirst'`: an offline load fails with an `offline` failure instead of waiting
  forever, and persisted data still shows.
- A 429 is never retried automatically: the problem state shows a countdown from `Retry-After` and the
  retry button unlocks at zero.

## Interface

```text
src/interface/
  app.tsx            providers: components, persisted query client, theme and mesh, toasts, router
  router.tsx         EVERY route, with its search validation; screens are lazy
  context.tsx        ComponentsProvider and useComponents
  theme.tsx          primary color: boot, provider, useTheme
  query-client.ts    query policy
  failure.ts         FailureError and asFailure
  route-effects.tsx  after each path change: focus to the h1, polite "Página: ..." announcement
  hooks/             content, session, tracking, countdown, document-title (title, description,
                     theme-color, og tags), prefetch, device-data
  mesh/              provider, layer, window, text, mark, worker
  components/        shell/, ui/ (icon, kicker, toast, shortcuts sheet), media/, states/, episodes/, player/,
                     library/ (confirmed clear, remove, genre tile, surprise button, empty state)
  screens/<name>/    one folder per screen
  lib/               visual helpers
  styles/app.css     Tailwind 4 import, tokens (@theme) and component classes
```

### Screen convention

Each screen is a folder `src/interface/screens/<name>/index.tsx` with a default export (the catalog folder
exports `AnimesScreen` and `MoviesScreen`). `router.tsx` registers every route once and loads the screen
lazily. A screen keeps its own files (and its own CSS) inside its folder; what two screens share lives in
`components/`. Route params and search are typed:
`useParams({ from: '/titulo/$id' })`, `useSearch({ from: '/busca' })`. The title route validates `temporada` and `faixa` (positive integers) so the episode list restores its season and range on reload; changing season or range replaces the URL.

| Route | Folder |
|---|---|
| `/` | `screens/home` |
| `/busca?q=` | `screens/search` |
| `/animes?page=`, `/filmes?page=` | `screens/catalog` |
| `/categoria/$slug?page=` | `screens/category` |
| `/titulo/$id?temporada=&faixa=` | `screens/title` |
| `/assistir/$id` | `screens/watch` |
| `/minha-lista?ordem=az` | `screens/saved` |
| `/historico` | `screens/history` |
| `/generos` | `screens/genres` |
| `/entrar`, `/criar-conta` | `screens/sign-in`, `screens/sign-up` |
| `/configuracoes` | `screens/settings` |
| not found | `screens/not-found` |

### Watch screen and the series

`/assistir/$id` needs the series for the episode list and for previous and next. Every link that has the
data passes router history state `{ series, play: true }` (the title page, the episode rows, "Continuar
assistindo" on the home). The state is typed in `components/episodes/history-state.ts`. On a deep link
without state the screen looks the episode up in the local history and takes its `seriesId`. If the device
does not know it either, the API's own answer for an episode lists only part of the series, so the screen
shows no previous, next or episode list and no link to the series; the player works as usual. A movie has
no seasons and needs none of this.

When there is no state and no local history, `useResolvedSeries` runs `resolveSeries` (`controllers/series-resolver.ts`): it takes the series name from `title.episode` (the structured `EpisodeRef`) or the subtitle, looks it up in `seriesMap` (verified by loading the series and checking it holds the episode), otherwise searches by name and accepts the first of at most two exact matches that contains the episode, then remembers it. The heading (`describeHeading`, shared with the shell breadcrumb) takes the structured episode when present instead of parsing a string. Progress is saved with the episode's own `thumb` and the audio read from the series title, so history shows episode art.

### Platform behavior

- **View Transitions.** `app.tsx` calls `router.update({ defaultViewTransition })` at runtime, so
  `router.tsx` stays untouched. The router starts the transitions itself, so `app.tsx` wraps
  `document.startViewTransition` once and attaches a no-op catch to `ready`, `updateCallbackDone` and
  `finished`: a transition skipped by a quick second navigation rejects with `InvalidStateError`, which
  nobody awaits. The console stays clean while navigating back and forth quickly. A same-document transition runs only when `startViewTransition` exists, the
  tab is visible, the path changed and `prefers-reduced-motion` is off. The shared element is the cover:
  `view-transition-name: cover` sits on the leaf `<img>` only (set inline on the clicked poster for 2 s, and
  on `.tt-cover img`), never on a mesh-window ancestor, because a transform-like property on an ancestor of a
  mesh window breaks the pixel-aligned canvas.
- **Route changes.** `route-effects.tsx` moves focus to the main `h1` without scrolling, refocuses once if
  the loading state steals it, and announces the page. Scroll restoration is TanStack's; `PageHeading`
  resets the scroll only when its `pageKey` changes.
- **Player shortcuts** are one document-level `keydown` listener in `video-player.tsx` (not tied to focus inside the stage): space or `k`, `j`/`l`, arrows, digits, `m`, `f`, `t` (theater mode), `s` (skip intro), `n`, Escape. It ignores typing, open dialogs, buttons for space and Enter, and arrow up and down unless the pointer or focus is on the player.
- **Keyboard.** `ShortcutsSheet` (a native `<dialog>`, so focus trap, Escape and focus return are the
  browser's) opens with `?`; `/` focuses the search (both obey the single-key preference, `useSingleKeyShortcuts`); the sheet also opens from Configurações ("Ver atalhos") and the footer ("Atalhos de teclado") through `OPEN_SHORTCUTS_EVENT`, and lists F6; `g` then `h`, `a` or `f` goes home, animes or filmes
  within 1.2 s, except on `/assistir/*` where `F` is the player's fullscreen (`chords` in `ShortcutEvent`). `logic/shortcuts.ts` decides and never fires while typing or with ctrl, alt or meta held.
- **Media Session.** For a direct stream `components/player/use-media-session.ts` sets metadata (series,
  episode, cover), play, pause, seek back and forward by 10 s, seek to, previous and next (only when they
  exist) and the position state, throttled to once a second. The mapping is `logic/media-session.ts`.
- **Resume.** A saved position over 5 s (`RESUME_MIN_SEC`) seeks on load and shows "Retomando de ..." for 7 s (`RESUME_TOAST_MS`).
- **Theater mode** (`prefs.theatre`) widens the stage; on the watch screen it removes the Voltar button above the stage and aligns the stage into view.
- **Player end.** The up-next card shows in the last 20 s (`UP_NEXT_LEAD_SEC`) of an episode of at least 60 s once 92% is reached (`FINISHED_RATIO`), or at the end; its autoplay countdown is 8 s (`UP_NEXT_COUNTDOWN_SEC`). An episode counts
  as watched only when `completesEpisode` says so, so skipping early does not mark it. With no next episode
  the end card offers replay and a link back to the series (or movie page).

A problem state is an `h1` when it is the whole page (a title that failed to load) and an `h2` when the
screen already has an `h1` (`ProblemState` takes `heading`).

## Mesh

`logic/mesh` holds the pure color math, the palette and the painter. The mesh derives from an earlier
private project and was adapted here: a single light palette (the site has one theme), no recorded-video
mode and no shape windows, plus `MeshText`. `controllers/theme.ts` exposes them to the interface and to the
worker (the interface may not import `logic`). `interface/mesh` holds the React side: one `MeshProvider`
per app owns the single worker and the frame; each `MeshLayer` is a clipped layer with a fixed canvas that
copies the frame. Rules are in `DESIGN.md`. Without `OffscreenCanvas` the windows keep their CSS gradient
(`--mesh-fallback`) instead of painting on the main thread.

The primary color is applied in `main.tsx` before React renders: `bootTheme` reads the stored color,
derives the palette and writes `--mesh-brand`, `--mesh-glow` and `--mesh-fallback` on `<html>`. The page
is therefore never painted with the wrong color. `useTheme().setPrimary(hex)` validates, stores and applies.

## What the contract does not say

- **Slides have no text.** `/v1/home` slides are `{ id, image }`. The home hero asks `useTitle(slide.id)`
  for the name, synopsis and genres: one extra request, cached.
- **Cards have no shape.** "Novos episódios" cards are episode thumbnails (16:9) while the other sections
  are covers (2:3). `contractToCard` marks a card `wide` when its image path contains `/episode/`. This is
  a guess about the origin's image URLs, kept in the adapter so one place changes if it breaks. Wide cards
  link to `/assistir/$id`, posters to `/titulo/$id`.
- **A title has no kind.** `titleKind` calls a title a series when it has seasons; `describeTitle` also
  reports `playable` when it has players. An episode id returns the series' seasons and its own players.
- **Search hits carry `kind` as a free string.** It is passed along, never interpreted.
- **Ids are opaque.** Nothing builds or parses one; ids are passed to the gateway as received, only
  percent-encoded in the path.
- **Ranking is in the section title.** A home section title carrying a ranking is parsed by `sectionLabel` into `ranking`; the home renders that row numbered ("Em alta"). Nothing else in the API ranks.

## Known limits

- Episode lists are folded into ranges of 50 and seasons instead of virtualized.
- The watch screen uses the native `<video>` for a direct stream and a sandboxed iframe for the others.
  Resume uses the position stored on the device.
- Tracking does not sync between tabs, only the sign-out does.
- Category pages are titled with the slug, and genres on the title page are plain chips: the API gives names
  only, no slug.
- `MeshText` and every window need `OffscreenCanvas` for animation. Safari before 16.4 shows the gradient
  only.
- Not yet verified in a real browser: fullscreen, Picture-in-Picture, touch gestures, screen-reader output, the service worker and PWA install, iframe players end to end, live 429/503/offline states, Firefox and Safari, forced colors, and Media Session on a phone. The session lifecycle and cross-tab sign-out are covered by unit tests only.
- Page meta (title, description, theme-color, og tags) is set on the client. Crawlers that do not run
  JavaScript see only `index.html`, and `og:image` is a relative URL.
- `/historico`, `/minha-lista` and `/generos` belong to the library screens; see the README.
- The toast takes an optional action (`useToast()(text, { label, onClick })`, 8 s); undo offers use it, so there is one toast host. Each toast owns its timer (paused on hover and focus-within); the provider handles F6 (focus the newest action) and returns focus afterwards.
- Focus after a removal or an undo (`components/library/focus.ts`): list items carry `data-fk`; `keepFocusNear` waits for the removed item to leave the DOM and focuses the neighbor found by key (the list may remount, e.g. the continue row switching between featured cards and the rail), falling back to the empty-state action or the page heading; `focusRestored` does the same for the restored item.
- The home hero button reads the same `findContinueTarget` as the title page ("Continuar T1 E138" to that episode, otherwise the first episode, or the title page while the title is not loaded). Route-change focus ignores a navigation whose decoded path is the same, so season and range changes (which re-encode a raw colon) keep focus.
- Offline shell: `vite.config.ts` has an inline plugin that emits `sw.js` from `sw-template.js` with the list of built `assets/*` files plus `offline.html` and the two latin fonts, and a cache name hashed from that list, the worker template and the bytes of the non-hashed files; `main.tsx` also reloads once on `vite:preloadError`. The worker caches nothing at runtime, ignores `/v1/`, `/health` and `/sw.js`, serves precached files cache-first, and answers failed navigations with `offline.html`. `main.tsx` registers it when `import.meta.env.PROD`.
- **Blank titles.** A blank title or card name becomes `null` at the adapter (`usableName` in `models/text.ts`) and a blank search hit becomes "Título". The title page, the crumb and the watch screen fall back to the router state (`preview`, `seriesName`), then the device history or favorites, then "Título". History and favorites read through the same rule.
- Device data export also carries `shortcutsEnabled` (absent in older files means on); "Restaurar padrão" of the player preferences turns single-key shortcuts back on. Controllers cannot import controllers, so `controllers/device-data.ts` reads the key through storage.
- `knownMovie` is now `findMovie`, which also returns the name and cover seen in a listing; the title screen and the context bar use it so a movie deep link says Filmes and shows what is known.
- No password recovery exists (no API endpoint); the sign-in screen says so.
- Fonts are copied into `public/fonts` instead of installed from `@fontsource-variable/*`, so no dependency was
  added and the build emits only the four files (Big Shoulders Display and Figtree, SIL OFL, see the README).
- Sign-in does not persist on Safari over plain HTTP (the `Secure` cookie).
