# Design

This document is the source for the visual direction; `src/interface/styles/app.css` holds the tokens and
`src/interface/mesh` the mesh. Text shown to people is Brazilian Portuguese.

## Principles

- A dark theater. Content art carries the color; the interface stays quiet.
- Posters are frameless 2:3 images with a 12px radius. Uppercase heavy type (`--font-stamp`) is
  punctuation: hero titles, page titles, state headings. Body and controls use the UI face.
- The brand color is never a flat fill. Highlights are windows onto one animated mesh gradient with grain.
- Navigation is icons only at every width. Names exist as `aria-label` and as a tooltip on hover and focus.
- Notebook first (1366x768), and it must hold from 360 to 3440 wide.

## Tokens

### Color

| Token | Value | Use |
|---|---|---|
| `bg` | `#040714` | page |
| `nav` | `#010104` | hero base, deepest surface |
| `foot` | `#0e0b14` | footer |
| `s1` | `#12131d` | floating surfaces (nav, search, cards) |
| `s2` | `#1e1f24` | image placeholders |
| `s3` | `#282a36` | avatars, scrollbar |
| `tx` | `#fafafa` | text |
| `tx2` | `#b7b8bd` | secondary text |
| `tx3` | `#c0c0c0` | meta text on art |
| `ink` / `--mesh-ink` | `#02172a` or `#fafafa` | text on a mesh window, chosen from the primary |
| `hair` | `rgb(229 231 235 / 0.14)` | hairlines |
| `--float-line` | `rgb(229 231 235 / 0.2)` | border of floating surfaces |
| `--mesh-brand` | the primary color, default `#5433eb` | derives the mesh and the hover ring |
| `--mesh-ring` | brand 65% + white, lightened to 3:1 | ring on posters, search and fields |
| `--mesh-glow` | palette color 2 at 55% | light cast by a lit window: an offset, negative-spread shadow (`0 0.5rem 1.5rem -0.375rem`) under the nav item, the preview dot and a focused or current search field; it spills downwards like light from the window, not a neon halo around it |
| `--mesh-fallback` | four radial gradients | what a window shows before the first frame |

### Accent tokens (one source: `logic/mesh/accent.ts`)

`--mesh-ring` and `--accent-*` are derived from the primary in one place, `accentOf(primary)`, and applied by
`applyThemeVariables`. The derivation keeps the primary's hue and chroma and only raises lightness (OKLab)
until the floor is met, so a violet stays violet instead of turning white; a color that already passes is
kept as picked (yellow stays yellow). Near-black and near-white primaries have no hue and go gray or white.

| Token | Floor | Default | Use |
|---|---|---|---|
| `--accent` | 4.5:1 on `s2` (`#1e1f24`) | `#7a7af6` | text and icons: kickers, links, "Ver tudo", chip hover, card title on hover, pressed icon buttons, focus outline, caret, badges, panel subtitles |
| `--accent-ring` / `--mesh-ring` | 3.6:1 on `bg` | `#5f46fc` | non-text: field borders, switch track, selection, `accent-color`, soft tints |
| `--accent-soft` | ring at 16% | | hover fill (ghost button, icon button, pager, season tab), chip fill, skeleton tint, art placeholder tint, state icon disc |
| `--accent-line` | ring at 50% | | borders of chips, badges, toasts, episode hover, scrollbar thumb |
| `--accent-ink` | the ink that reads on the ring | `#fafafa` | text on `--accent-ring` (selection, switch knob) |

Rules: text on the page uses `--accent` (never `--mesh-brand`, which is 2.9:1); a surface is a mesh window,
never a flat `--accent-ring` fill, except tiny parts (switch track, selection). Text on a window is
`--mesh-ink`. Tests: `tests/logic/mesh.test.ts` ("accent tokens") for six primaries, including yellow,
near-black and near-white.

### Where the primary appears

| Place | How |
|---|---|
| Hero kicker, title kicker, auth kicker | `Kicker`: a 2rem mesh dash then accent text |
| Hero progress | segments: a track with a mesh fill that grows over the 8 s dwell (CSS `dwell`), paused on hover, focus and pause, full under reduced motion; advancing is the fill's `animationend` |
| Page titles (catalog, category, settings), the 404 code, auth titles, the episodes and players headings | `MeshText` over display type, lifted 50% toward `--accent` so it reads (the raw violet mesh is about 2.6:1 on the page) |
| Page title rule | `.title-rule`, a short mesh bar under catalog and category titles |
| Home band | `Band` between rows two and three: a full-width mesh window with ink text, light button, and a poster. Content is real: last watched, else first favorite, else "Ver animes / Ver filmes" |
| Progress on cards and episodes | `MeshProgress` on a dark track |
| Active season tab, active page, nav item, primary buttons, pressed "Minha lista" | mesh windows (`Button` with `aria-pressed="true"` and variant ghost lights itself) |
| Toasts | accent-line border and a mesh dot |
| Poster hover and focus | 2px `--accent` ring, lift shadow, title turns accent; no transform on any ancestor of a window |
| Badges | dark chip, `--accent` text, accent-line inset border |
| Chips, form focus, switch, selection, scrollbar, caret, skeleton shimmer | accent tokens |
| Settings preview | button, nav dot, poster ring, progress, season tab, chip, link and a focused field |

Inactive nav icons are `#9a9ca6`. The focus ring on text controls is 2px `--accent`; on a mesh window it is inset and `--mesh-ink`. Plain brand measured 2.92:1 on `bg`,
so rings use the lifted tokens above.

### Type

Two self-hosted variable fonts, both under the SIL Open Font License 1.1 (`public/fonts/LICENSE.txt`),
woff2, latin and latin-ext subsets only (94.6 KB for the four files, 103 KB with the license):

| Role | Family | Why |
|---|---|---|
| Stamp (`--font-stamp`) | Big Shoulders Display, wght 100 to 900, used at 900 | A condensed, poster-lettering face with real character at heavy weights: it keeps the "stamp" look on every OS, fits long Portuguese titles on one or two lines, and its accents on capitals (Ç, Ã, Ê, Õ) stay clear. It is not one of the overused UI faces |
| UI (`--font-ui`) | Figtree, wght 300 to 900 | Friendly, open, readable at 12 to 16px, has tabular numerals (`tnum`), so counters and times do not jitter |

`@font-face` uses `font-display: swap` and `unicode-range`, so the latin-ext files download only when a glyph
needs them. The display faces carry `size-adjust: 115%`: the condensed face is narrow, and one scale in
the face keeps every existing `clamp()` size working without touching it. Each family has a metric-adjusted
fallback (`Nagare Display Fallback`: Arial Bold at 78%, ascent 145%, descent 31%; `Nagare Text Fallback`:
Arial at 96.2%, ascent 98.8%, descent 26%), measured against the real face so a swap changes widths by
about 1% in text and a few percent in capitals. Only `display-latin.woff2` and `text-latin.woff2` are
preloaded in `index.html`. The stacks end in system fonts. Stamp titles use 0.01em tracking (condensed
capitals need a little air). CLS measured 0 on direct loads of the home and of a title at 1366 wide. Body is
1rem/1.5 with 0.025em tracking.

| Role | Size | Weight |
|---|---|---|
| Hero and `.display` | `clamp(2.4rem, 5.4vw, 6.6rem)`, line `--stamp-lh` (1.28), uppercase, stamp | 900 |
| Page title | `clamp(2rem, 1.2rem + 3vw, 5rem)`, line `--stamp-lh`, uppercase, stamp | 900 |
| State heading | `clamp(1.5rem, 1rem + 1.6vw, 2.75rem)`, uppercase, stamp | 900 |
| Row heading | `clamp(1.15rem, 0.5vw + 1rem, 1.6rem)` | 700 |
| Card title | 0.875rem | 700 |
| Card subtitle, meta | 0.75rem | 400 |
| Kicker | 0.8125rem, uppercase, 0.14em | 700 |

All sizes are in rem. The root size scales above 1920px: `max(16px, 16px + (100vw - 1920px) * 0.006)`
(19.84px at 2560, 24px at 3840). Because spacing and type are rem, the whole layout grows with it, so
type does not shrink on ultrawide screens.

### Radius

Cards, buttons, fields and the stage: 12px (`0.75rem`). Floating nav column: 1.75rem. Pills and circles:
`62.4375rem` (a radius that always reads as a full round). Mesh windows take the radius of the piece they
sit in through the `radius` prop.

### Spacing and layout

- Gutter `--gut`: `clamp(1rem, 2.6vw, 5rem)`. Gap `--gap`: `clamp(0.625rem, 1vw, 1.5rem)`.
- Row spacing `clamp(2.25rem, 4vw, 4rem)`. The first row starts `clamp(1.5rem, 3vw, 2.5rem)` below the hero
  (pulling it 24px up under the hero glued it to the carousel controls). The hero title is
  clamped to two lines so that the tallest slide cannot push the first row off a 1366x768 screen: the row
  heading sits at about 613px and its tiles peek above the fold.
- Tiles per row (`--n0`, posters): 2.4 below 500px, then 3.4 (500), 4.2 (768), 5 (1024), 5.5 (1280),
  6.8 (1700), 7.8 (2000), 10 (2400), 13.2 (3000). The fractional count shows the edge of the next tile, which
  tells people the row scrolls. Wide tiles use `--nw0`: 1.4, 2.3, 2.8, 3.2, 3.6, 4.6, 5.4, 7, 9.
- Grids use `repeat(auto-fill, minmax(clamp(8.5rem, 11vw, 15rem), 1fr))`.
- Shell: a 6rem column (`--rail`) holds the floating nav; content takes the rest.

### Motion

- Poster art scales to 1.05 over 0.4s (`cubic-bezier(0.2, 0.7, 0.2, 1)`) on hover and focus.
- Play badge fades in over 0.2s; color and background changes 0.15s.
- The mesh animates at 30 fps in a worker and only while a window is on screen and the tab is visible.
- `prefers-reduced-motion: reduce` disables every animation and transition, and the mesh draws one still frame.

## Components

| Component | Rules |
|---|---|
| Floating nav | Desktop: sticky column on the left, 12px from the edges, brand mark on top, three destinations, then settings and account at the bottom. Phone: centered pill at the bottom, 12px above the safe area, `width: max-content`. Items are 48px circles. |
| Nav item | `aria-label`, `aria-current="page"` on the selected one. Selected: a mesh window with `--mesh-ink` icon and a soft glow (`box-shadow` on a sibling pseudo-element of the `li`). Hover on the lit item draws a 1.5px white inset outline; focus draws a 2px ink inset outline. Tooltip from `data-tip` on hover and focus. |
| Search field | Pill, `s1`, 1px float line, icon inside on the left, always in the top bar. The focus ring is the brand-tint ring. |
| Buttons | 3rem tall, 12px radius. `mesh` is a window with ink text. `ghost` has a 45% border. `light` is `tx` with ink text. Small is 2.5rem. Icon buttons are 2.75rem round. Disabled is 45% opacity. |
| Poster card | 2:3 frameless image, 12px radius, caption below (title 700, subtitle secondary), first tag as a badge, play badge on hover. Progress is a 6px mesh bar on the image bottom over a dark track. Hover and focus: 2px accent ring, lift shadow, title in accent. The image fades in; a missing or failed image leaves a tinted placeholder with a film icon. |
| Wide card | Same, 16:9, used for episodes. |
| Audio chip | `DUB` or `LEG` chip (`.aud`, 0.75rem) once per card, in the caption line only (never in the hover strip), and in each search suggestion; shown only when the data says so, from the normalized `audio` field, so the raw "(Dublado)" suffix never shows. Search suggestions say "Série" or "Filme", never the raw kind. |
| Continue watching | With three or more items a snapping rail of wide cards; with one or two a featured layout (`cf-card`: thumbnail with progress, series, code and episode, time left, a mesh "Continuar" button, remove button), up to 38rem each, so a lone card never sits in an empty rail. |
| Row | Heading, arrows on the right (hidden on phones), a snap-scrolling rail. No subtitle beside the heading. Arrow keys move focus between tiles. |
| Ranked row | "Em alta": a section whose title carries a ranking renders numbered; each card gets its position as a numeral beside the poster (`rank`). |
| Hero | Slides come with no text; the name, genres (at most four) and synopsis come from one title lookup per slide. Dwell 8 s, paused on hover, focus and with the pause button, still under reduced motion. Full-bleed art, scrim from the left, copy block at the bottom left, kicker, display title, meta, synopsis (3 lines), actions. On phones the art is 15rem on top and the copy follows; the scrim ends in the page color so no edge crosses the title. The sharp art is capped at 1440px wide and the hero height at 640px (about 1.4x the 1030px source). |
| Grid | Auto-fill poster grid, 40 items per page from the API. |
| Pagination | Round 2.75rem buttons; the current page is a mesh window with `aria-current="page"`. |
| Skeleton | `s2` to `s3` shimmer at the exact aspect ratio of what loads. |
| State | Centred icon, stamp heading (`h1` when it is the whole page, `h2` otherwise), one paragraph, actions. See below. |
| Form field | Label above, 3rem input, hint below, error in place of the hint. `live="alert"` (default) gives the error `role="alert"`; `live="polite"` keeps one persistent `aria-live="polite"` region and is used by the hex field, which shows its error on blur or after 0.9 s without typing. |
| Switch | A native checkbox with `role="switch"` and `aria-checked`; 2.75 by 1.5rem track. OFF: dark track with a 1px light inset line and the thumb on the left. ON: accent track, thumb on the right with a check mark in the accent color, so the state reads without hue (verified with a near-black primary). The whole label is the hit area (at least 2.75rem). |
| Toast | Pill at the bottom centre (centered with `left: 0; right: 0`, never `translate`, because it holds a mesh dot), accent-line border, `aria-live="polite"`, 4s. `useToast()(text, { label, onClick })` adds an action button (8 s, 2.75rem on touch); undo offers use it. The timer pauses on hover and while focus is inside; F6 focuses the newest action (a screen-reader-only hint in the live region says so), Escape dismisses, and focus returns to where it was before F6 (or to `main`). |
| Top bar | Opaque `--color-bg` for its whole height with a 0.75rem fade below it, so scrolled content never shows behind the brand mark or the search field. No `backdrop-filter`. |
| Context and sub bars | `.crumbs` and `.subnav` have fixed minimum heights (2.5 and 3.5rem) and do not wrap, so nothing moves when data arrives. |

### Display type and accents

Big Shoulders draws capital accents 1.13em above the baseline (cap height 0.92em, cedilla 0.19em below). A
tight line-height therefore clips the acute of "PRÓXIMO" in an `overflow: hidden` box and, in a wrapped
title, lets the accent touch the line above (it then reads as a cedilla on the letter over it). Rule for
every use of the stamp face: `line-height: var(--stamp-lh)` (1.28) and, where the box clips (`overflow:
hidden`, `line-clamp`: band title, hero title, genre tile name), `padding-block: var(--cap-room)
var(--cap-below)` with the same negative margins so layout does not move. Single digits and the 404 code
may stay tighter. Verified by measuring glyph bounds of "ÁÉÍÓÚÂÊÔÃÕÇ" (canvas `measureText`) against the
box at 390, 1366 and 2560.

## Mesh window rules

The mesh is one animated surface. Every highlight is a window onto it, so two pieces on screen show
matching slices and the surface stays put while the page scrolls.

How it works: one worker paints a small frame (0.4 points per pixel, at most 320 on the long side) at 30
fps. Each window holds a `position: fixed` canvas the size of the viewport inside a clipped layer, and
copies the latest frame into it. The window's own layer is clipped with `clip-path: inset(0 round R)`, so
only the part under the piece shows.

Rules:

1. No ancestor of a window may have `transform`, `filter`, `backdrop-filter`, `perspective`,
   `will-change` or `contain`. The fixed canvas would become relative to that ancestor and the slice
   would not match. Sticky and fixed positioning and `overflow` are fine. Bars use an opaque surface, not
   blur.
2. A window is `position: relative; isolation: isolate` (`.mesh-host`) and carries a `MeshLayer` child
   with `z-index: -1`. The clip is on the layer, not on the host, so the host's outline and box-shadow
   (the focus ring and the glow) are not clipped. Do not add `overflow: hidden` assumptions to a window.
3. Text on a window uses `--mesh-ink`, which is dark (`#02172a`) or light (`#fafafa`) depending on the
   primary color (`meshInk`). Every palette color keeps at least 5:1 against that ink, and the painted
   mesh stays above 4.5:1 (tested). No body copy, lists or forms on a window.
4. A new piece with mesh is one more window. Never add a canvas that paints on its own.
5. Windows only paint while visible (IntersectionObserver); the worker pauses with no window on screen or a
   hidden tab.
6. The brand mark is `mark.svg` as a CSS mask over a window, so it follows the primary color.
7. Text as a window (`MeshText`): `background-clip: text` over a background image stretched to the text box, which the
   provider refreshes about 8 times per second from the current frame. Each new image is decoded before it is
   applied and layered over the previous one, so the text never shows a gap. Use only for large display type.
   Caveats: updates are slower than the other windows, and with forced colors the text falls back to `CanvasText`.
8. Destructive actions are never mesh windows.

The palette comes from one primary color (default `#5433eb`), stored on the device and applied before
the first paint. Four spots move around the primary's hue (offsets of -34, 0, +14 and +28 degrees in OKLCH, lightness steps
around it) so the mesh drifts from indigo through the chosen color to a violet-magenta end instead of one flat
violet; the skew keeps the pink end small. Windows still read
as the chosen color, with lightness clamped to 0.4 to 0.97 and pushed until the ink passes. The first
version forced lightness to 0.7 to 0.97 and rotated violet to cyan, which is why windows looked pale.
`--mesh-ring` is the focus and hover ring: the primary with its hue kept and lightness raised to 3.6:1 on the
page (see Accent tokens).

## Player and watch screen

- The stage is 16:9 and clipped; controls sit on a bottom scrim and hide after inactivity while playing.
  Icon buttons are 2.75rem; each has a tooltip from `data-tip`. The progress bar is a `MeshProgress`; the
  pressed state, focus ring and spinner use `--accent`. Theater mode (`t`) widens the stage, drops the Voltar button above it and scrolls it into view; the default speed,
  volume, theater and autoplay-next persist in `nagare:playerPrefs`.
- Keys (one document-level listener, so they work without focusing the stage): space or `k` play, `j`/`l` or left and right arrows seek 10 s, `0` to `9` jump to that tenth, up and down change volume, `m` mute, `f`
  fullscreen, `t` theater, `s` skip intro, `n` next. The volume slider is a keyboard slider on a 0 to 100 scale.
- Resuming shows "Retomando de ..." for 7 s. Up next appears in the last 20 s once 92% is reached, with an 8 s ring countdown; dismissing it keeps playing. With no
  next episode the end card ("Fim do episódio") offers "Assistir de novo" (focused) and a link back to the
  series or the movie page.
- The series link above the title is a `Kicker` inside a link, at least 2.75rem tall.
- Fullscreen goes through the stage container. It is reviewed in code but was not verified in a real
  fullscreen session, nor was Picture-in-Picture.
- The title page's episode list has season tabs, a range select and, from 13 episodes, a "Ir para o episódio" field; all use the accent tokens (hover fill, border, focus outline). Season and range live in the URL (`?temporada=&faixa=`).

## Search

The top-bar field is a combobox: typing shows suggestions from the catalog (`useSuggestions`), an empty
focus shows the recent searches, arrows move the active option and Enter opens it. The `/busca` screen has
a `Busca` heading, the field, a result count in a `Kicker` (`role="status"`), a grid, skeletons while
loading and the states "Nada encontrado" and "O que vamos assistir?" (ideas: six genres and a link to all).

## Navigation states

Nav items are icon links with `aria-label`; the active one is a mesh window with `aria-current="page"`.
Something is always lit where a place exists: on `/busca` the search field is the current place (2px ring,
downward glow and a mesh disc behind its icon); on an unknown URL no section is lit and the brand link gets a
visible ring and a tooltip ("Início") so the way home is obvious. Footer, genre chips, breadcrumb, "Limpar
busca" and sub-navigation tabs are 2.75rem on phones (padding, or a pseudo-element hit area for chips).
Sub-navigation (`Catálogo`/`Gêneros` under `/animes`, `/generos`, `/categoria`; `Minha lista`/`Histórico`
under the library) and the breadcrumb belong to the shell; see the README for the routes `/historico`,
`/minha-lista` and `/generos`.

## Transitions and shortcuts

- Opening a title from a poster runs a same-document View Transition: the poster image and `.tt-cover img`
  share `view-transition-name: cover` (leaf images only, so rule 1 of the mesh holds). Root cross-fade is
  0.18 s, the cover group 0.36 s. Reduced motion skips the transition and kills the pseudo-elements.
- `/`, `?` and `g` follow the one-key switch; the sheet also opens from Configurações and the footer. `?` opens the shortcuts sheet, a modal `<dialog>` with "Fechar" focused first. `/` focuses search and
  `g` then `h`, `a`, `f` navigates. Nothing fires while typing or with ctrl, alt or meta.

## Settings

Heading spacing: `main > .page-head` and `main > .page-title` take `margin-top: 3.5rem` unless a sub-navigation precedes `main`, so every route puts the title 68px under the search pill at 1366 (measured on /busca, /filmes, /animes, /generos, /historico, /minha-lista, /configuracoes).

Sections: Cor principal (swatches, hex field, native picker, preview), Movimento, Conta, Reprodução
(autoplay-next, theater, one-key shortcuts switch, default speed, restore volume) and Dados neste dispositivo (history, favorites,
catalog cache, recent searches, player preferences, each with a count and a confirmed clear; then export
and import); clearing the cache also forgets the series map. Confirmations focus "Cancelar", never the destructive button. Export downloads
`nagare-dados-YYYY-MM-DD.json`; import reads a file, shows "agora" and "depois" counts for history and
favorites plus preferences and color, and replaces only after "Substituir tudo" (Cancelar is focused,
Escape cancels). Unreadable, foreign, newer or oversized files get one plain sentence.
The two columns are balanced by content height.

## States

| State | Trigger | Content |
|---|---|---|
| Loading | query pending | skeletons with the final aspect ratio; never a spinner alone |
| Empty | no results | icon, heading, one line |
| 404 | not-found | `NotFoundState`: a mesh code ("404") or icon, a stamp heading, one paragraph and links (home, animes, gêneros, buscar); page, title and episode variants change only the copy |
| 429 | rate-limited | "Calma, são muitos pedidos", a countdown from `Retry-After`, retry disabled until zero |
| 503 | unavailable | "Serviço indisponível", countdown from `Retry-After` when present, retry |
| Offline | network error | "Sem conexão", retry; cached content stays visible |
| Offline shell | navigation fails with no network (production build, service worker) | `offline.html`: "Você está offline", one retry button, display face and the default violet; no data |
| Generic | anything else | "Algo deu errado", retry, the request id in small type |
| Form failure | auth error | one line under the fields, with a countdown on 429 |

A failed refetch keeps showing the data already on screen; the problem state only replaces the page when
there is nothing to show.

## Responsive rules

- At most 520px tall (a phone on its side, or 1366x768 at 200% zoom): the bottom dock becomes a static pill
  at the top of the page, the top bar is not sticky and `--dock` is 0, so nothing fixed covers the content
  (measured at 683x384 and 900x400, no horizontal overflow).
- 768px is the shell threshold: below it the nav becomes the bottom pill and the top bar shows the mark.
- Below 768px the hero stacks (art on top, copy below), buttons and icon buttons are 3rem, row arrows are
  hidden and rows scroll by touch.
- 1366x768 is the reference: hero about 64vh, the first row peeks above the fold.
- From 2000px up the rem scale grows type, spacing and tile counts; nothing is capped in px.
- Every width from 360 to 3440 must have no horizontal overflow.

## Accessibility

- Skip link first in the tab order, then nav, search, content.
- Visible focus everywhere: 2px outline, inset on mesh windows. Posters take the ring as a box shadow on
  their image box, which the row padding leaves room for; the native `<video>` keeps its ring inside the
  stage (`outline-offset: -3px`) because the stage clips overflow.
- `Escape` closes the destructive-action confirmation in settings and returns focus to its button.
- Targets are at least 44px on phones (measured at 390x844 and 360x740 on the home, catalog, search, title,
  history, saved, genres, sign-in, sign-up, settings and 404; zero interactive elements under 44px).
- `aria-current="page"` on the active nav item and the current page number; tabular numerals on counters.
- Route changes move focus to the `h1` and announce "Página: ..." in a polite live region.
- Respect `prefers-reduced-motion` and `forced-colors`. In forced colors mesh windows use `Highlight` with
  `HighlightText`, the canvases and grain are hidden, `MeshText` falls back to `CanvasText`, and controls,
  cards and skeletons get a visible border or outline. This was written to the platform rules and
  checked by reading; it was not run in a forced-colors browser.
