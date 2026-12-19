# Semantique

The source for the Semantique landing page, built with React, TypeScript, and Vite.

## Local development

```sh
npm install
npm run dev
```

Create a production build with `npm run build` and preview it with `npm run preview`.

The GitHub Actions workflow deploys the `main` branch to GitHub Pages.

## Articles

Articles live in `content/articles/` as Markdown with a small frontmatter block:

```md
---
title: What are System 1 models?
summary: One or two sentences shown in the article lists.
date: 2026-10-16
---

The article body, in plain Markdown. End with a `## Sources` list.
```

Then run `npm run articles`. From the Markdown alone it regenerates:

- `public/articles/<slug>.html` — the article page;
- `public/articles/index.html` — the list of every article, served at `/articles/`;
- `src/articles.generated.ts` — the manifest read by the landing page.

The landing links to and shows only the **newest** article; the dedicated page at
`/articles/` lists them all.

Every article shares one layout (`content/articles/_layout.html`), the shared
identity layer (`public/site.css`) and one article stylesheet
(`public/articles/article.css`), so headings, bold text, lists and the trailing
`## Sources` section are styled once and inherited everywhere. There is no
per-article HTML to maintain.

`npm run dev` and `npm run build` run the generator automatically, so adding a
Markdown file is usually all you need to do.

## Models

The model pages are generated the same way, from `content/models/`:

```md
---
family: ANT
family_slug: ant
type: decision
family_summary: Shown once per family, on the /models/ directory card.
name: ANT-4B
slug: ant-4b
tagline: One line under the name.
summary: One paragraph, shown in the gallery.
backbone: Qwen3.5-4B
parameters: 4.2B
trainable: 2632704
checkpoint: ant-4b-2026-10-24
licence: Apache-2.0
status: Work in progress
repo: https://github.com/semantique-team/ant-4b
article: /articles/building-ant-4b-and-ant-08b.html
test_accuracy: 0.739
ood_accuracy: 0.597
test_ece: 0.056
ood_ece: 0.123
latency: 372 ms warm, 14 tokens, M3
order: 1
---

The longer description of the model.
```

`npm run models` writes two things from that Markdown:

- `public/models/index.html` — the directory at `/models/`, one row per family,
  filtered by type (decision models and speech-to-text), from
  `content/models/_index.html`;
- `public/models/<family_slug>/index.html` — the family page, from
  `content/models/_layout-<family_slug>.html` when that file exists, otherwise
  from `content/models/_layout.html`. `/models/ant/` holds the model switcher,
  the numbers, the charts, how a decision is made and how to run it. A directory
  row can open one model directly with `?model=ant-08b`. `/models/moth/` is an
  STT page with its own layout: the model switcher (`{{tabs}}` and `{{panels}}`,
  rendered with STT metrics) and the family benchmark table (`{{benchmarks}}`)
  cover both Moth 0.8.1 and MOTH-50.

Every frontmatter field is available inside a family layout as `{{field}}`
(for example `{{summary}}`, `{{repo}}` or a custom metric), so a family layout
can stay data-driven without duplicating the Markdown. Moth adds STT-specific
fields such as `weights`, `demo`, `card`, `paper`, `release`, `wer_t600`,
`wer_fleurs_it`, `wer_fleurs_en` and `panel_note`, which the STT panel and
benchmark renderers read. A model with `status: Coming soon` is not given a page
of its own; its family layout places the pending card with `{{upcoming}}`,
rendered from the same frontmatter and body.

Both share `/site.css` (tokens, header, mobile menu, buttons, links, footer)
and are styled by `public/models/models.css`, with behaviour in
`public/models/models.js`: the filters, the model switcher, the section
entrances and the diagram caption. Mobile navigation on the generated pages is
handled by `public/site-nav.js`. Without JavaScript both lists and every model
still show, one after the other.

The numbers come from the model repositories themselves (`runs/*/metrics.json`
in `semantique-team/ant-4b` and `semantique-team/ant-08b`;
`runs/E-031/MODEL_CARD.md` and `runs/E-031/release-0.8.1.json` in
`semantique-team/moth-stt`; `MODEL_CARD.md` and
`runs/E-023/export-report-0.9.8.json` in `semantique-team/moth-50`). The charts
are generated from those published numbers and copied into `public/img/`.
