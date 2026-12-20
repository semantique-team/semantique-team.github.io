#!/usr/bin/env node
/*
 * Article build pipeline for the Semantique site.
 *
 *   content/articles/<slug>.md   →  public/articles/<slug>.html
 *   content/articles/*.md        →  public/articles/index.html   (all articles)
 *   content/articles/*.md        →  src/articles.generated.ts    (latest article
 *                                   and the index, consumed by the landing page)
 *
 * Articles are plain Markdown with a small frontmatter block:
 *
 *   ---
 *   title: What are System 1 models?
 *   summary: One or two sentences shown in listings.
 *   date: 2026-10-16
 *   eyebrow: Notes from the lab        # optional
 *   ---
 *
 * Files whose name starts with "_" are treated as layouts, not articles.
 *
 * A "## Sources" heading is detected and wrapped in <section class="sources">
 * so its list inherits the shared numbered style. Everything else — headings,
 * bold, lists, the Sources section — is styled once in
 * public/articles/article.css, so every article looks identical.
 *
 * Runs automatically before `npm run dev` and `npm run build` (see package.json).
 */

import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { marked } from 'marked'

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const sourceDir = path.join(root, 'content', 'articles')
const outDir = path.join(root, 'public', 'articles')
const manifestFile = path.join(root, 'src', 'articles.generated.ts')

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DEFAULT_EYEBROW = 'Notes from the lab'
const WORDS_PER_MINUTE = 220
const ARROW_SVG =
  '<svg aria-hidden="true" viewBox="0 0 16 16" fill="none"><path d="M3.25 8h9.5M8.5 3.75 12.75 8 8.5 12.25"/></svg>'
const IMAGE_SIZES = {
  '/img/ant-architecture.svg': [1000, 840],
  '/img/moth-architecture.svg': [1000, 680],
  '/img/charts/01-training-curves.png': [1520, 608],
  '/img/charts/02-quality-test-ood.png': [1520, 608],
  '/img/charts/03-per-use-case.png': [1280, 1040],
  '/img/charts/04-latency-mps.png': [1280, 736],
  '/img/charts/05-metal-8bit-gate.png': [1920, 608],
  '/img/charts/06-mlx-quantization.png': [1920, 608],
  '/img/charts/07-moth-wer.png': [1910, 758],
  '/img/charts/08-moth-rare-terms.png': [1591, 662],
  '/img/charts/09-moth-noise.png': [1398, 662],
  '/img/playground.png': [1908, 988],
}

main().catch((error) => {
  console.error('[articles] build failed')
  console.error(error)
  process.exitCode = 1
})

async function main() {
  const files = (await readdir(sourceDir))
    .filter((name) => name.endsWith('.md') && !name.startsWith('_'))
    .sort()

  const layout = await readFile(path.join(sourceDir, '_layout.html'), 'utf8')
  const indexLayout = await readFile(path.join(sourceDir, '_index-layout.html'), 'utf8')

  await mkdir(outDir, { recursive: true })

  const articles = []

  for (const file of files) {
    const raw = await readFile(path.join(sourceDir, file), 'utf8')
    const { data, body } = parseFrontmatter(raw)

    const slug = data.slug || file.replace(/\.md$/, '')
    const title = data.title || slug
    const content = upgradeFigures(wrapSources(await marked.parse(body, { gfm: true })))

    articles.push({
      slug,
      title,
      subtitle: data.subtitle || '',
      summary: data.summary || '',
      eyebrow: data.eyebrow || DEFAULT_EYEBROW,
      date: data.date || '',
      displayDate: formatDate(data.date),
      readingMinutes: estimateReadingMinutes(body),
      href: `/articles/${slug}.html`,
      content,
    })
  }

  articles.sort(byNewestFirst)

  for (let i = 0; i < articles.length; i += 1) {
    const article = articles[i]
    const newer = i > 0 ? articles[i - 1] : null
    const older = i < articles.length - 1 ? articles[i + 1] : null
    const subtitleBlock = article.subtitle
      ? `<p class="article-subtitle">${escapeHtml(keepModelIds(article.subtitle))}</p>`
      : ''

    const page = fill(layout, {
      title: escapeAttribute(article.title),
      description: escapeAttribute(article.summary || article.title),
      eyebrow: escapeHtml(article.eyebrow),
      heading: escapeHtml(keepModelIds(article.title)),
      subtitle: subtitleBlock,
      date: article.displayDate,
      readingMinutes: String(article.readingMinutes),
      content: article.content,
      prev_next: renderPrevNext(older, newer),
    })

    await writeFile(path.join(outDir, `${article.slug}.html`), page, 'utf8')
  }

  await writeFile(
    path.join(outDir, 'index.html'),
    fill(indexLayout, { items: renderIndexItems(articles) }),
    'utf8',
  )
  await writeFile(manifestFile, renderManifest(articles), 'utf8')

  console.log(
    `[articles] built ${articles.length} article(s) → public/articles/ and src/articles.generated.ts`,
  )
}

/* ------------------------------------------------------------------ steps */

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*\r?\n?/)
  if (!match) {
    return { data: {}, body: raw }
  }

  const data = {}
  for (const line of match[1].split(/\r?\n/)) {
    const separator = line.indexOf(':')
    if (separator === -1) continue

    const key = line.slice(0, separator).trim()
    let value = line.slice(separator + 1).trim()
    if (isQuoted(value)) {
      value = value.slice(1, -1)
    }
    if (key) {
      data[key] = value
    }
  }

  return { data, body: raw.slice(match[0].length) }
}

/** Wrap the trailing "## Sources" section so the shared numbered style applies. */
function wrapSources(html) {
  const match = html.match(/<h2[^>]*>\s*Sources\s*<\/h2>/i)
  if (!match) return html
  return `${html.slice(0, match.index)}<section class="sources">${html.slice(match.index)}</section>`
}

/** Convert standalone Markdown image paragraphs into zoomable semantic figures with captions. */
function upgradeFigures(html) {
  return html.replace(/<p>\s*<img\s+src="([^"]+)"\s+alt="([^"]*)"\s*\/?>\s*<\/p>/gi, (_match, src, alt) => {
    const size = IMAGE_SIZES[src]
    const dims = size ? ` width="${size[0]}" height="${size[1]}"` : ''
    const caption = alt ? `\n  <figcaption>${alt}</figcaption>` : ''
    return `<figure class="article-figure article-figure--wide">
  <button class="article-figure-btn" type="button" data-zoom-src="${src}" data-zoom-alt="${alt}" aria-label="Enlarge image: ${alt || 'figure'}">
    <img src="${src}" alt="${alt}"${dims} loading="lazy" />
    <span class="article-figure-zoom" aria-hidden="true">Zoom</span>
  </button>${caption}
</figure>`
  })
}

function renderPrevNext(older, newer) {
  if (!older && !newer) return ''
  const item = (label, article, cls) =>
    article
      ? `<a class="article-nav-link ${cls}" href="${article.href}">
          <span class="article-nav-label">${label}</span>
          <span class="article-nav-title">${escapeHtml(keepModelIds(article.title))}</span>
        </a>`
      : '<span class="article-nav-spacer" aria-hidden="true"></span>'

  return `<nav class="article-nav" aria-label="More articles">
        ${item('Previous article', older, 'is-prev')}
        ${item('Next article', newer, 'is-next')}
      </nav>`
}

function keepModelIds(text) {
  return String(text).replace(/\b(ANT|MOTH)-([0-9A-Za-z]+)\b/g, '$1\u2011$2')
}

function renderIndexItems(articles) {
  if (articles.length === 0) {
    return '        <p class="index-empty">No articles yet.</p>'
  }

  return articles
    .map(
      (article) => `        <a class="index-item" href="${article.href}">
          <span class="index-item-head">
            <span class="index-item-title">${escapeHtml(keepModelIds(article.title))}</span>
            <span class="index-item-date">${article.displayDate}</span>
          </span>
          <span class="index-item-summary">${escapeHtml(article.summary)}</span>
          <span class="index-item-more">${article.readingMinutes} min read ${ARROW_SVG}</span>
        </a>`,
    )
    .join('\n')
}

function renderManifest(articles) {
  const entries = articles
    .map(
      (article) => `  {
    slug: ${quote(article.slug)},
    title: ${quote(article.title)},
    summary: ${quote(article.summary)},
    date: ${quote(article.date)},
    displayDate: ${quote(article.displayDate)},
    readingMinutes: ${article.readingMinutes},
    href: ${quote(article.href)},
  },`,
    )
    .join('\n')

  return `// AUTO-GENERATED by scripts/build-articles.mjs — do not edit by hand.
// Source of truth: content/articles/*.md

export type Article = {
  slug: string
  title: string
  summary: string
  /** Publication date, ISO (YYYY-MM-DD). */
  date: string
  /** Human-readable date, e.g. "16 Oct 2026". */
  displayDate: string
  readingMinutes: number
  /** Public path, e.g. "/articles/system-one-models.html". */
  href: string
}

/** Published articles, newest first. Consumed by the landing page. */
export const articles: Article[] = [
${entries}
]
`
}

/* ----------------------------------------------------------------- helpers */

function fill(template, vars) {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key) =>
    key in vars ? String(vars[key]) : match,
  )
}

function byNewestFirst(a, b) {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1
  return a.title.localeCompare(b.title)
}

function formatDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '')
  if (!match) return iso || ''

  const [, year, month, day] = match
  return `${Number(day)} ${MONTHS[Number(month) - 1] ?? month} ${year}`
}

function estimateReadingMinutes(markdown) {
  const words = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/[#>*_~[\]()!|-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length

  return Math.max(1, Math.round(words / WORDS_PER_MINUTE))
}

function isQuoted(value) {
  return (
    value.length > 1 &&
    ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))
  )
}

function escapeHtml(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

function escapeAttribute(value) {
  return escapeHtml(value).replaceAll('"', '&quot;')
}

function quote(value) {
  return JSON.stringify(String(value))
}
