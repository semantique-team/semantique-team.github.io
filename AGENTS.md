# AGENTS.md — Semantique site

Guidance for coding agents working in this repo. Read this before touching any
markup, stylesheet, or content file.

## What this is

The Semantique landing page and its generated sub-sites (articles, model pages),
built with React + TypeScript + Vite. Deployed to GitHub Pages from `main` via
`.github/workflows/deploy.yml`. Everything is static; there is no backend.

## Repo map

| Path | What it is |
| --- | --- |
| `src/App.tsx`, `src/styles.css` | The landing page and its layout stylesheet |
| `src/articles.generated.ts` | **Generated** article manifest (do not edit) |
| `content/articles/*.md` | Article sources (Markdown + frontmatter) |
| `content/models/*.md` | Model page sources (Markdown + frontmatter) |
| `content/**/_layout*.html`, `_index*.html` | HTML templates for the generators |
| `scripts/build-articles.mjs`, `scripts/build-models.mjs` | The generators |
| `public/site.css` | Shared identity layer: tokens, header, mobile menu, buttons, links, labels, footer |
| `public/site-nav.js` | Mobile navigation toggle for the generated (non-React) pages |
| `public/articles/article.css` | Layout for all article pages and the articles index |
| `public/models/models.css`, `public/models/models.js` | Styles and behaviour for `/models/` |
| `public/img/` | Charts, screenshots and diagrams actually shown on the site |
| `dist/` | Build output (gitignored) |

**Generated files — never hand-edit.** They carry a `GENERATED FILE` banner and
are rewritten from Markdown on every `npm run dev` / `npm run build`:

- `public/articles/<slug>.html`, `public/articles/index.html`, `src/articles.generated.ts`
- `public/models/index.html`, `public/models/<family_slug>/index.html`

To change one of these pages, change its Markdown in `content/`, its template in
`content/**/_layout*.html`, or the shared CSS — then run the generator.

## Commands

```sh
npm install
npm run dev        # regenerates articles + models, then Vite
npm run build      # tsc -b && vite build (regenerates first)
npm run lint       # oxlint
npm run articles   # regenerate article pages only
npm run models     # regenerate model pages only
```

Run `npm run lint` and `npm run build` before committing anything visual.

## Design system

One voice across three surfaces: the landing, the articles and the model pages.
Every page loads `/site.css` first (shared tokens, header, mobile menu, buttons,
text links, labels, skip link, footer), then its surface stylesheet:

- `src/styles.css` — landing layout and sections
- `public/articles/article.css` — reading column, article typography, index
- `public/models/models.css` — model heroes, panels, charts, directory

When you add a page or a section, use the tokens and primitives from
`public/site.css`; put layout-only rules in the surface stylesheet. Do not invent
new colours or a second accent.

### The idea: "Semantic Index"

An editorial research index in a dark room. Warm black ground, paper-light
type, a deeper black panel for anything that behaves like an instrument
(decision demo, transcript, code), and one vermilion signal that marks the live
thing. Serif display headlines (Instrument Serif) give the lab a published,
human voice; Manrope carries the prose; DM Mono indexes the metadata. Flat
fills, square 2px corners, hairline rules, no shadows. The warmth says "made by
two engineers", the single signal says "this is what we are working on".

There is one theme only: dark. The site never switches to light and does not
follow `prefers-color-scheme`.

### House rules

- Flat fills only. No gradients. No shadows at rest (only the open mobile menu
  sheet gets a shadow so it separates from the page).
- One accent per region, used sparingly: live dot, display italic, active nav
  underline, links, focus ring, primary hover, active bar in a demonstration.
  Never colour body copy with it.
- Sentence case for headings and buttons. Uppercase only for the DM Mono label
  style (`.eyebrow`, `.micro-label`, metadata, tags).
- Specimen panels (`.hero-panel`, `.decision`, `.transcript`, `pre`, `.shot`)
  sit on `--panel`, deeper than the page, with paper text and `--signal-light`
  for the active/ready state. Light-filled controls (`.button`, active `.tab`)
  invert to `--paper` text on `--ink`.
- Icons are inline SVG strokes inheriting `currentColor` (`1.4–1.5` stroke,
  round caps, 16px grid). No icon fonts, no decorative emoji.

### Colour tokens

All tokens live in `public/site.css`. Do not introduce new values.

| Token | Value | Use |
| --- | --- | --- |
| `--paper` | `#0c0d0b` | Page ground, text on light fills |
| `--paper-2` | `#161812` | Alternate surface, hover fill, code inline ground |
| `--card` | `#131510` | Cards, panels, reading plates, image frames |
| `--panel` | `#070805` | Deep specimen panels: decision demo, transcript, code, screenshot frame |
| `--panel-2` | `#13150f` | Inner stage of specimen panels |
| `--ink` | `#f4f0e6` | Headings, primary text, light fills (button, active tab, rules) |
| `--body` | `#cfcabc` | Long-form body |
| `--muted` | `#a8a394` | Supporting copy, captions |
| `--quiet` | `#938f81` | Mono labels, faint metadata (≥4.5:1 on paper/paper-2/card) |
| `--rule` | `#30332a` | Hairline dividers and borders |
| `--rule-strong` | `#626652` | Card/input borders, stronger dividers (≥3:1 on ground) |
| `--signal` | `#e04a2b` | Vermilion accent: display italic, marks, focus ring, selection, bars, links underline |
| `--signal-ink` | `#ff8968` | Bright accent for small text, links, active nav, hover (passes AA on dark) |
| `--signal-light` | `#ff8968` | Accent inside specimen panels |
| `--on-ink` | `#f4f0e6` | Primary text on specimen panels |
| `--on-ink-muted` | `#b8b4a5` | Supporting text on specimen panels |
| `--on-ink-quiet` | `#908d81` | Mono labels on specimen panels |

`--signal` is for large display type and non-text marks; body-sized links use
`--signal-ink`. On specimen panels the accent is `--signal-light`.
`::selection` is `--paper` text on `--signal` background. `color-scheme: dark`,
`theme-color: #0c0d0b`.

### Typography

Three families, loaded from Google Fonts at the top of `public/site.css`:

- **Instrument Serif** (`400`, plus italic) — display and editorial headings.
  `--serif`, fallback `'Iowan Old Style', 'Palatino Linotype', Georgia, serif`.
- **Manrope** (`400–800`) — body, UI, buttons, small headings. `--sans`.
- **DM Mono** (`400/500`) — labels, metadata, code. `--mono`.

Type scale (reuse these values; use `clamp()` for display sizes):

| Role | Size | Weight | Tracking / leading |
| --- | --- | --- | --- |
| Landing hero `h1` | `clamp(4rem, 8.2vw, 7.9rem)` | 400 serif | `-0.025em`, `0.92` |
| Models hero `h1` | `clamp(4rem, 7.4vw, 7rem)` | 400 serif | `-0.025em`, `0.92` |
| Section `h2` | `clamp(2.8rem, 4.4vw, 4.4rem)` | 400 serif | `-0.02em`, `0.96` |
| Article `h1` | `clamp(3.3rem, 7vw, 5.6rem)` | 400 serif | `-0.02em`, `0.95` |
| Card/panel title | `2rem–2.6rem` (serif) | 400 | `-0.01em`, `1.05` |
| Lead paragraph | `17–22px` | 400 sans | `1.55–1.65` |
| Body / article | `16–18px` | 400 sans | `1.65–1.75` |
| Mono label | `11px` | 500 | uppercase, `0.08em` |
| Article meta | `11px` mono | 400 | uppercase, `0.07em` |

Hierarchy comes from serif-vs-sans, size and ink-vs-muted, not from boxes.
Keep body measure at 42–62ch (articles: 740px reading column; landing prose
~52ch; wide figures 920px). Break long words or URLs (`overflow-wrap`) in
display headings, cards and article copy.

### Layout

- Shell: `--shell: min(1200px, calc(100% - 64px))`, centred with `.page-shell`.
  Steps to `calc(100% - 48px)` at ≤980px and `calc(100% - 40px)` at ≤640px.
- Articles: `.shell` = `min(740px, calc(100% - 48px))`; `.shell--wide` = 920px
  for the index. Mobile moves to `calc(100% - 40px)`.
- Sticky header: `72px` tall (`64px` at ≤760px), opaque `--paper` with a 1px
  `--rule` bottom border. It does not blur or float. `scroll-padding-top` is
  `92px` desktop / `78px` mobile so anchor targets clear it.
- Breakpoints: `980px` (two-column grids collapse to one), `780px` (cards),
  `760px` (navigation collapses to the mobile sheet), `640px` (mobile type,
  spacing and button stacks), `380px` (very narrow labels). Do not add others
  without a reason.
- Vertical rhythm: sections `88–120px` top/bottom on desktop, `60–92px` on
  mobile. Empty space is composed; keep column edges exact.
- Every grid child that holds text gets `min-width: 0`; prevent horizontal
  overflow at 320px (`main { overflow-x: clip }` where a demonstration or
  screenshot could push the page; long titles use `overflow-wrap: break-word`).

### Components

- **Header / navigation** (`.site-header`, `.site-nav`, `.nav-toggle`):
  desktop shows three 44px-high links (Lab, Models, Articles), 15px/600
  (check exact numbers in `public/site.css`); the underline animates from the
  left; `aria-current="page"` keeps it underlined and switches the colour to
  `--signal-ink`. Lab is the home page and carries `aria-current="page"` on the
  landing; generated pages hard-code it on their own link. No in-page anchors in
  the nav — only real pages.
  At ≤760px the toggle appears (44px high, bordered `--card`, Menu ↔ Close).
  The open sheet sits under the header, full width, with 56px-tall links in
  30px Instrument Serif and 1px `--rule` separators; the current link gets a
  signal dot. Menu closes on Escape (focus returns to the toggle), outside
  click, link click, or when the viewport crosses back to desktop. Without
  JavaScript, the links simply wrap under the brand.
- **Skip link** (`.skip-link`): fixed top-left, hidden above the viewport until
  focused, then an ink pill with paper text. Present on every page, targets
  `#main`.
- **Primary button** (`.button`): `--ink` (paper-light) fill, `--paper` dark
  text, `min-height: 48px`, padding `0 24px`, 15px/700, radius 2px. Hover fills
  with `--signal-ink`; active nudges `translateY(1px)`.
- **Text link with arrow** (`.text-link`): 14px/700, `--ink` text, 1.5px
  underline in `--signal` offset 5px; hover turns text/underline `--signal-ink`
  and slides the 16px arrow 3px right. On specimen panels it is `--on-ink` text
  with a `--signal-light` underline.
- **Mono label** (`.eyebrow`, `.micro-label`): DM Mono 11px/500, uppercase,
  `0.08em`; the `//` slash (`.section-slash`) uses `--signal-ink`;
  `.status-dot` is an 8px signal circle used once beside the hero eyebrow.
- **Cards / panels**: `--card` fill, 1px `--rule-strong` border, radius 2px;
  content panels (`.focus-card`, `.shared`, `.model-panels`) add a 2px `--ink`
  top rule, directory cards (`.family-card`) a 3px `--ink` left bar and move
  to `--paper-2` + ink border + signal bar on hover. No shadows.
- **Specimen panel** (`.hero-panel`, `.decision`, `.transcript`, `pre`,
  `.shot`): `--panel` fill, `1px --rule-strong` border, `--on-ink` text, inner
  stage `--panel-2` with 1px paper/18% borders; reserved for live
  demonstrations, answer previews, transcripts and code. Accent inside is
  `--signal-light`.
- **Tabs** (`.switcher`, `.tab`, `.is-active`): 46px-high bordered buttons on
  card fill; hover moves to `--paper-2`/ink border; active is `--ink` fill with
  `--paper` text. Roving `tabindex` with Arrow/Home/End keys, `role="tablist"` /
  `"tab"` / `"tabpanel"`, `aria-selected`, and `hidden` on the inactive family.
- **Charts and screenshots**: real assets from `public/img/`; every chart is
  drawn on its own dark ground. Figures use `.plate` (1px rule-strong border,
  `--card` ground) or `.shot` (aspect-ratio crop inside a `--panel` frame).
  Captions are 14px muted sans or 11px uppercase mono for short credits.

### Interactive states

- **Hover**: 160ms ease colour/fill changes, underline growth, 3px arrow slide,
  no scaling or bouncing.
- **Focus-visible**: `a:focus-visible, button:focus-visible` → `2px solid
  var(--signal)`, `outline-offset: 3px`, radius 2px. Never remove or shrink it.
- **Selection**: `--paper` text on `--signal` background.
- **Menu open**: header gets `.nav-open`; toggle label switches; sheet displayed
  with `aria-expanded="true"`; outside click and Escape dismiss it.
- **Disabled/hover fallback**: if an element should not be interactive it is
  not a link or button — no fake disabled states.

### Motion

Almost still. Hover transitions are 160ms ease; arrow slides move 3px; entrance
reveals (`.model-panel` bars, `[data-reveal]` sections on model pages) are
opt-in under `prefers-reduced-motion: no-preference`, driven by
IntersectionObserver in `public/models/models.js`. A slow 26s drift runs on
playground screenshot crops only under no-preference. Under
`prefers-reduced-motion: reduce`, `scroll-behavior` is `auto` and every
animation/transition is reduced to 0.01ms in each stylesheet's final block.
Never autoplay looping media without a reduced-motion fallback.

### Accessibility (do not regress)

- Skip link to `#main` on every page (landing, article pages, index, models
  directory and family pages).
- Visible 2px signal focus ring on all links and buttons.
- Mobile menu toggle and all nav links are at least 44px tall; touch targets
  never shrink below 44px.
- Header nav uses `aria-current`; switchers use the ARIA tabs pattern; the
  mobile toggle uses `aria-expanded` + `aria-controls`.
- Body/supporting text meets AA on paper, paper-2, card and specimen panel
  fills; the accent used for small text is `--signal-ink` on dark grounds and
  `--signal-light` on specimen panels.
- Images carry meaningful `alt`; decorative marks use `alt=""`. Language is
  set (`lang="en"`).
- Check horizontal overflow at 320px before shipping.

### Imagery

Precise, not loud: real charts, model interfaces and screenshots at column
width, each doing one job. Source files live in `public/img/` (charts,
playground screenshot, architecture diagrams, Moth waveform and mark). No stock
photography, no decorative illustration, no generated mockups. Backgrounds stay
flat; charts keep their own dark plotting ground and are framed in a bordered
plate. The ant mark from `/favicon.png` (a white tile with the black mark)
appears as the specimen mark in the hero stage; the paper-light `/logo.svg`
wordmark sits directly on the dark header.

## Content workflow

**Articles** — `content/articles/<slug>.md` with frontmatter `title`,
`summary`, `date`. End every article with a `## Sources` list. `npm run
articles` regenerates the page, the `/articles/` index and
`src/articles.generated.ts`. The landing shows only the newest article.

**Models** — `content/models/<slug>.md` with the frontmatter documented in
`README.md` (family, tagline, metrics, repo, …). `npm run models` regenerates
the `/models/` directory and one page per family from
`content/models/_layout-<family_slug>.html` or the shared
`content/models/_layout.html`. Metrics come from the model repos' published
artifacts (`runs/*/metrics.json` for ANT; `runs/E-031/MODEL_CARD.md` and
`runs/E-031/release-0.8.1.json` for Moth); never round or invent numbers.

Template changes go in `content/**/_layout*.html`. A family can override the
shared `content/models/_layout.html` with `content/models/_layout-<family_slug>.html`
(Moth uses `_layout-moth.html`); every frontmatter field is available in that
layout as `{{field}}`. That is the intended leverage point. A model with
`status: Coming soon` is not built into a page of its own: the family layout
places it with `{{upcoming}}`, and the directory card marks it.

## Commit style

Conventional commits as in the history: `feat(fe): …`, `fix(fe): …`,
`docs: …`. Keep the working tree clean of generated noise (`dist/`,
`.taste-skill/` are gitignored). Always `git pull` before starting; `main` is
what deploys.
