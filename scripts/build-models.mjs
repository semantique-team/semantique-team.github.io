#!/usr/bin/env node
/*
 * Models build pipeline for the Semantique site.
 *
 *   content/models/<slug>.md  →  public/models/index.html   (the model gallery)
 *
 * Each model is a Markdown file with a frontmatter block:
 *
 *   ---
 *   name: ANT-4B
 *   slug: ant-4b
 *   tagline: One line
 *   summary: One paragraph, shown in the gallery.
 *   backbone: Qwen3.5-4B
 *   parameters: 4.2B
 *   trainable: 2632704
 *   checkpoint: ant-4b-2026-10-24
 *   licence: Apache-2.0
 *   status: Work in progress
 *   repo: https://github.com/semantique-team/ant-4b
 *   article: /articles/building-ant-4b-and-ant-08b.html
 *   test_accuracy: 0.739
 *   ood_accuracy: 0.597
 *   test_ece: 0.056
 *   ood_ece: 0.123
 *   latency: 372 ms warm, 14 tokens, M3
 *   order: 1
 *   ---
 *
 * The body is the longer description of the model, shown under the summary.
 *
 * A family can override the shared `_layout.html` with
 * `_layout-<family_slug>.html`; every frontmatter field is available to that
 * layout as `{{field}}`.
 *
 * A model with `status: Coming soon` is not given a page of its own. Its family
 * layout can place a release-pending card with `{{upcoming}}`, rendered from the
 * same frontmatter and body.
 *
 * Runs automatically before `npm run dev` and `npm run build` (see package.json).
 */

import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { marked } from 'marked'

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const sourceDir = path.join(root, 'content', 'models')
const outDir = path.join(root, 'public', 'models')
const ARROW_SVG =
  '<svg aria-hidden="true" viewBox="0 0 16 16" fill="none"><path d="M3.25 8h9.5M8.5 3.75 12.75 8 8.5 12.25" /></svg>'
const EXTERNAL_SVG =
  '<svg aria-hidden="true" viewBox="0 0 16 16" fill="none"><path d="M6 3.5h6.5V10M12.5 3.5 5 11" /></svg>'

main().catch((error) => {
  console.error('[models] build failed')
  console.error(error)
  process.exitCode = 1
})

async function main() {
  const files = (await readdir(sourceDir))
    .filter((name) => name.endsWith('.md') && !name.startsWith('_'))
    .sort()

  const defaultLayout = await readFile(path.join(sourceDir, '_layout.html'), 'utf8')
  const indexLayout = await readFile(path.join(sourceDir, '_index.html'), 'utf8')

  await mkdir(outDir, { recursive: true })

  const models = []
  for (const file of files) {
    const raw = await readFile(path.join(sourceDir, file), 'utf8')
    const { data, body } = parseFrontmatter(raw)
    models.push({
      slug: data.slug || file.replace(/\.md$/, ''),
      name: data.name || data.slug || file,
      tagline: data.tagline || '',
      summary: data.summary || '',
      body: marked.parse(body, { gfm: true }).trim(),
      backbone: data.backbone || '',
      parameters: data.parameters || '',
      trainable: data.trainable || '',
      checkpoint: data.checkpoint || '',
      licence: data.licence || '',
      status: data.status || '',
      repo: data.repo || '',
      article: data.article || '',
      latency: data.latency || '',
      testAccuracy: Number(data.test_accuracy || 0),
      oodAccuracy: Number(data.ood_accuracy || 0),
      testEce: Number(data.test_ece || 0),
      oodEce: Number(data.ood_ece || 0),
      order: Number(data.order || 99),
      family: data.family || 'ANT',
      familySlug: data.family_slug || 'ant',
      familySummary: data.family_summary || '',
      type: data.type || 'decision',
      raw: data,
    })
  }

  models.sort((a, b) => a.order - b.order)

  // One page per family: /models/<family>/ holds the full family detail.
  const families = new Map()
  for (const model of models) {
    if (!families.has(model.familySlug)) families.set(model.familySlug, [])
    families.get(model.familySlug).push(model)
  }

  for (const [slug, members] of families) {
    const familyLayout = await readFamilyLayout(slug, defaultLayout)
    const published = members.filter((model) => !/coming soon/i.test(model.status))
    const primary = published[0] || members[0]
    const sibling = published[1]
    const isStt = primary.type === 'stt'
    const page = fill(familyLayout, {
      tabs: published.map((model, index) => renderTab(model, index)).join('\n          '),
      panels: published
        .map((model, index) =>
          isStt ? renderSttPanel(model, index) : renderPanel(model, index, published),
        )
        .join('\n          '),
      benchmarks: isStt ? renderSttBenchmarks(published) : '',
      model_count: String(members.length),
      family_name: primary.family,
      body: primary.body,
      ...Object.fromEntries(
        Object.entries(primary.raw).map(([key, value]) => [key, escapeHtml(value)]),
      ),
      sibling_name: sibling ? escapeHtml(sibling.name) : '',
      sibling_package: sibling ? escapeHtml(sibling.raw.package || '') : '',
      sibling_wer_t600: sibling ? escapeHtml(sibling.raw.wer_t600 || '') : '',
      sibling_demo: sibling ? escapeHtml(sibling.raw.demo || '') : '',
      sibling_weights: sibling ? escapeHtml(sibling.raw.weights || '') : '',
      sibling_repo: sibling ? escapeHtml(sibling.raw.repo || '') : '',
      sibling_wer_fleurs_en: sibling ? escapeHtml(sibling.raw.wer_fleurs_en || '') : '',
      sibling_wer_cs_fleurs: sibling ? escapeHtml(sibling.raw.wer_cs_fleurs || '') : '',
      sibling_package_bytes: sibling ? escapeHtml(sibling.raw.package_bytes || '') : '',
      sibling_remaining_bytes: sibling ? escapeHtml(sibling.raw.remaining_bytes || '') : '',
      upcoming: renderUpcoming(members),
    })
    await mkdir(path.join(outDir, slug), { recursive: true })
    await writeFile(path.join(outDir, slug, 'index.html'), page, 'utf8')
  }

  // The directory at /models/: one article card per family, all visible by default.
  const allCards = Array.from(families.values())
    .map((members) => renderCard(members))
    .join('\n          ')
  const countDecision = Array.from(families.values()).filter((m) => m[0].type === 'decision').length
  const countStt = Array.from(families.values()).filter((m) => m[0].type === 'stt').length

  await writeFile(
    path.join(outDir, 'index.html'),
    fill(indexLayout, {
      all_cards: allCards,
      count_all: String(families.size),
      count_decision: String(countDecision),
      count_stt: String(countStt),
    }),
    'utf8',
  )

  console.log(
    `[models] built ${models.length} model(s) in ${families.size} famil(y/ies) → /models/ and /models/<family>/`,
  )
}

async function readFamilyLayout(slug, fallback) {
  try {
    return await readFile(path.join(sourceDir, `_layout-${slug}.html`), 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') return fallback
    throw error
  }
}

/* ------------------------------------------------------------------ steps */

function renderCard(members) {
  const first = members[0]
  const typeLabels = { decision: 'Decision models', stt: 'Speech-to-text models' }
  const typeLabel = typeLabels[first.type] || `${first.type.toUpperCase()} models`
  const names = members.map((model) => {
    const label = escapeHtml(model.name)
    return /coming soon/i.test(model.status)
      ? `${label} <span class="badge">Coming soon</span>`
      : label
  })
  const list =
    names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]
  const summary = members.find((model) => model.familySummary)?.familySummary || ''

  const published = members.filter((model) => !/coming soon/i.test(model.status))
  const stats = buildCardStats(first.type, published)
  const quickLinks = buildCardLinks(first.type, first.familySlug, first.family, published)

  return `<article class="family-card" data-family-type="${escapeHtml(first.type)}" data-reveal>
            <div class="family-card-head">
              <span class="family-card-type">${escapeHtml(typeLabel)}</span>
              <h3 class="family-card-name">
                <a class="family-card-title-link" href="/models/${escapeHtml(first.familySlug)}/">${escapeHtml(first.family)} family</a>
              </h3>
              <p class="family-card-members">${list}</p>
            </div>
            <div class="family-card-body">
              <p class="family-card-summary">${escapeHtml(summary)}</p>
              <dl class="family-stats">
${stats.map(([label, value]) => `                <div class="family-stat"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('\n')}
              </dl>
              <div class="family-card-actions">
                <a class="text-link" href="/models/${escapeHtml(first.familySlug)}/">Open the ${escapeHtml(first.family)} family ${ARROW_SVG}</a>
                ${quickLinks}
              </div>
            </div>
          </article>`
}

function buildCardStats(type, published) {
  if (!published.length) return []
  const first = published[0]
  const second = published[1]
  if (type === 'stt') {
    const pkg = second && second.raw.package
      ? `${first.raw.package} / ${second.raw.package}`
      : first.raw.package || ''
    const headline = second && second.raw.wer_t600
      ? `${second.raw.wer_t600} WER (${second.name})`
      : first.raw.wer_t600 ? `${first.raw.wer_t600} WER` : ''
    const latestStatus = second ? second.status : first.status
    return [
      ['Packages', pkg],
      ['T-600 best', headline],
      ['Licence', first.licence],
      ['Status', latestStatus],
    ].filter(([, value]) => value)
  }
  const params = second ? `${first.parameters} / ${second.parameters}` : first.parameters
  const acc = first.testAccuracy ? `${first.testAccuracy.toFixed(3)} (${first.name})` : ''
  return [
    ['Parameters', params],
    ['Test accuracy', acc],
    ['Licence', first.licence],
    ['Status', first.status],
  ].filter(([, value]) => value)
}

function buildCardLinks(type, familySlug, _familyName, published) {
  const first = published[0]
  const second = published[1]
  if (type === 'stt') {
    const links = []
    const featured = second || first
    if (featured?.raw?.demo) {
      links.push(externalLink(featured.raw.demo, `Try ${featured.name}`))
    }
    if (featured?.raw?.weights) {
      links.push(externalLink(featured.raw.weights, 'Weights'))
    }
    if (first?.raw?.paper) {
      links.push(externalLink(first.raw.paper, 'Paper'))
    }
    return links.join('\n                ')
  }
  const links = [
    externalLink('https://github.com/semantique-team/playground', 'Playground'),
  ]
  if (first?.article) {
    links.push(`<a class="family-quick-link" href="${escapeHtml(first.article)}">Build log ${ARROW_SVG}</a>`)
  }
  if (familySlug && first?.repo) {
    links.push(externalLink(first.repo, 'Repo'))
  }
  return links.join('\n                ')
}

function externalLink(href, text) {
  return `<a class="family-quick-link" href="${escapeHtml(href)}" target="_blank" rel="noreferrer" aria-label="${escapeHtml(text)} (opens in a new tab)">${escapeHtml(text)} ${EXTERNAL_SVG}</a>`
}

function renderTab(model, index) {
  const active = index === 0 ? ' is-active' : ''
  const selected = index === 0 ? 'true' : 'false'
  return `<button
            class="tab${active}"
            type="button"
            role="tab"
            id="tab-${model.slug}"
            aria-controls="panel-${model.slug}"
            aria-selected="${selected}"
            data-model="${model.slug}"
          >
            ${escapeHtml(model.name)}
          </button>`
}

function renderPanel(model, index, all) {
  const other = all.find((m) => m.slug !== model.slug)
  const active = index === 0 ? ' is-active' : ''

  const specs = [
    ['Backbone', model.backbone],
    ['Parameters', model.parameters],
    ['Trainable head', model.trainable ? `${model.trainable} parameters` : ''],
    ['Checkpoint', model.checkpoint],
    ['Licence', model.licence],
    ['Status', model.status],
    ['Warm latency', model.latency],
  ].filter(([, value]) => value)

  const comparison = other
    ? `<p class="metric-compare">
        ${escapeHtml(other.name)} on the same splits: ${other.testAccuracy.toFixed(3)}
        test, ${other.oodAccuracy.toFixed(3)} out-of-distribution.
      </p>`
    : ''

  return `<div
            class="model-panel${active}"
            role="tabpanel"
            id="panel-${model.slug}"
            aria-labelledby="tab-${model.slug}"
            data-model="${model.slug}"
          >
            <div class="panel-copy">
              <h3 class="panel-name">
                ${escapeHtml(model.name)}
                <span class="panel-tagline">${escapeHtml(model.tagline)}</span>
              </h3>
              <p class="panel-summary">${escapeHtml(model.summary)}</p>
              <div class="panel-body">${model.body}</div>
              <p class="panel-links">
                <a class="text-link" href="${escapeHtml(model.repo)}" target="_blank" rel="noreferrer" aria-label="Repository (opens in a new tab)">Repository ${EXTERNAL_SVG}</a>
                <a class="text-link" href="${escapeHtml(model.article)}">Build log ${ARROW_SVG}</a>
                <a class="text-link" href="https://github.com/semantique-team/playground" target="_blank" rel="noreferrer" aria-label="Playground (opens in a new tab)">Playground ${EXTERNAL_SVG}</a>
              </p>
            </div>
            <div class="panel-side">
              <dl class="spec-list">
${specs.map(([label, value]) => `                <div class="spec"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('\n')}
              </dl>
              <div class="metrics">
                ${metric('Test accuracy, 648 rows', model.testAccuracy)}
                ${metric('Out-of-distribution, 456 rows', model.oodAccuracy)}
                <p class="metric-note">
                  Calibration error: ${model.testEce.toFixed(3)} on the test split,
                  ${model.oodEce.toFixed(3)} out of distribution.
                </p>
                ${comparison}
              </div>
            </div>
          </div>`
}

/* ----------------------------------------------------------- STT panels */

function renderSttPanel(model, index) {
  const raw = model.raw
  const active = index === 0 ? ' is-active' : ''
  const version = raw.version ? ` ${escapeHtml(raw.version)}` : ''
  const stat = (value, label) =>
    value
      ? `<div class="stat">
                  <span class="stat-value">${escapeHtml(value)}</span>
                  <span class="stat-label">${escapeHtml(label)}</span>
                </div>`
      : ''
  const link = (href, text, isExternal = true) =>
    href
      ? isExternal
        ? `<a class="text-link" href="${escapeHtml(href)}" target="_blank" rel="noreferrer" aria-label="${escapeHtml(text)} (opens in a new tab)">${escapeHtml(text)} ${EXTERNAL_SVG}</a>`
        : `<a class="text-link" href="${escapeHtml(href)}">${escapeHtml(text)} ${ARROW_SVG}</a>`
      : ''
  const spec = (label, value) =>
    value
      ? `<div class="spec"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`
      : ''
  const paperOrRelease = raw.paper
    ? link(raw.paper, 'Read the paper')
    : link(raw.release, 'Release notes')

  return `<div
            class="model-panel${active}"
            role="tabpanel"
            id="panel-${escapeHtml(model.slug)}"
            aria-labelledby="tab-${escapeHtml(model.slug)}"
            data-model="${escapeHtml(model.slug)}"
          >
            <div class="panel-copy">
              <h3 class="panel-name">
                ${escapeHtml(model.name)}${version}
                <span class="panel-tagline">${escapeHtml(model.tagline)}</span>
              </h3>
              <p class="panel-summary">${escapeHtml(model.summary)}</p>
              <div class="panel-body">${model.body}</div>
              <p class="panel-links">
                ${link(raw.card, 'Model card and weights')}
                ${link(raw.demo, 'Live demo')}
                ${link(raw.repo, 'Repository')}
                ${paperOrRelease}
              </p>
            </div>
            <div class="panel-side">
              <dl class="spec-list">
                ${spec('Backbone', model.backbone)}
                ${spec('Parameters', raw.parameters_exact || model.parameters)}
                ${spec('Package', raw.package)}
                ${spec('Checkpoint', model.checkpoint)}
                ${spec('Licence', model.licence)}
                ${spec('Status', model.status)}
                ${spec('Decoding', raw.decoding)}
                ${spec('Browser RTFx', raw.browser_rtfx ? `${raw.browser_rtfx}×` : '')}
              </dl>
              <div class="stt-stats">
                ${stat(raw.wer_t600, 'WER, T-600, 600 clips')}
                ${stat(raw.eta_t600, 'ETA, T-600, %')}
                ${stat(raw.wer_fleurs_it, 'WER, FLEURS-IT')}
                ${stat(raw.wer_fleurs_en, 'WER, FLEURS-EN')}
              </div>
              ${raw.panel_note ? `<p class="metric-note">${escapeHtml(raw.panel_note)}</p>` : ''}
            </div>
          </div>`
}

/* ------------------------------------------------------- STT benchmarks */

function renderSttBenchmarks(models) {
  const rows = [
    ['Parameters', 'parameters_exact'],
    ['Package', 'package'],
    ['T-600 WER, 600 clips', 'wer_t600'],
    ['T-600 ETA, %', 'eta_t600'],
    ['FLEURS-IT WER, 697 clips', 'wer_fleurs_it'],
    ['FLEURS-EN WER, 525 clips', 'wer_fleurs_en'],
    ['S1-dev WER, 960 clips', 'wer_s1_dev'],
    ['CS-FLEURS-READ WER, 176', 'wer_cs_fleurs'],
    ['Browser RTFx (WASM)', 'browser_rtfx'],
  ]
  const header = models
    .map((model) => `<th scope="col">${escapeHtml(model.name)}</th>`)
    .join('')
  const body = rows
    .map(([label, field]) => {
      const cells = models
        .map((model) => {
          const value = model.raw[field]
          const missing = value === undefined || value === ''
          return `<td${missing ? ' class="is-empty"' : ''}>${escapeHtml(
            String(missing ? 'not published' : value),
          )}</td>`
        })
        .join('')
      return `<tr><th scope="row">${escapeHtml(label)}</th>${cells}</tr>`
    })
    .join('\n          ')

  const first = models[0]
  const second = models[1]
  const notes = []
  if (first.raw.wer_s3) {
    notes.push(
      `Published ${first.name} uses its original 5.4 MB LM (${first.raw.wer_t600} WER / ${first.raw.eta_t600} ETA on T-600; held-out S3 ${first.raw.wer_s3} WER / ${first.raw.eta_s3} ETA). Re-scoring 0.8.1 with MOTH-50's E-034c LM yields 13.70 WER / 76.13 ETA on T-600.`,
    )
  }
  if (second && second.raw.wer_s1) {
    notes.push(
      `${second.name}: S1-dev ${second.raw.wer_s1} WER / ${second.raw.eta_s1} ETA; ` +
        `CS-FLEURS-READ ${second.raw.wer_cs_fleurs} WER ` +
        '(176 utterances, one speaker, test-only). Values are shown at each release artifact\'s published precision.',
    )
  }

  return `<div class="bench-wrap" data-reveal>
        <table class="bench-table">
          <thead>
            <tr><th scope="col">Metric</th>${header}</tr>
          </thead>
          <tbody>
          ${body}
          </tbody>
        </table>
      </div>
      <p class="metric-note">${notes.map(escapeHtml).join(' ')}</p>`
}

/* --------------------------------------------------------- upcoming model */

function renderUpcoming(members) {
  const upcoming = members.find((model) => /coming soon/i.test(model.status))
  if (!upcoming) return ''

  const specs = [
    ['Package', upcoming.raw.package],
    ['Status', upcoming.status],
    ['Release', upcoming.raw.release],
  ].filter(([, value]) => value)

  return `<div class="upcoming" data-reveal>
            <div class="upcoming-copy">
              <h3 class="upcoming-name">
                ${escapeHtml(upcoming.name)}
                <span class="badge">${escapeHtml(upcoming.status)}</span>
              </h3>
              <p class="upcoming-tagline">${escapeHtml(upcoming.tagline)}</p>
              <p class="upcoming-summary">${escapeHtml(upcoming.summary)}</p>
              <div class="upcoming-body">${upcoming.body}</div>
            </div>
            <div class="upcoming-side">
              <dl class="spec-list">
${specs.map(([label, value]) => `                <div class="spec"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('\n')}
              </dl>
            </div>
          </div>`
}

function metric(label, value) {
  return `<div class="metric">
                  <div class="metric-head">
                    <span class="metric-name">${escapeHtml(label)}</span>
                    <span class="metric-value">${value.toFixed(3)}</span>
                  </div>
                  <div class="metric-track"><span class="metric-fill" style="width: ${(value * 100).toFixed(1)}%"></span></div>
                </div>`
}

/* ----------------------------------------------------------------- helpers */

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

function fill(template, vars) {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key) =>
    key in vars ? String(vars[key]) : match,
  )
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
