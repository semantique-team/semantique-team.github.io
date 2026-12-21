/* Shared Stigmergy & Beam Filaments lateral scrollbar (Option B).
 *
 * Loaded with `defer` on every Semantique surface (landing, articles index,
 * article pages, models directory, ANT and Moth family pages).
 *
 * - Activates only on desktop viewports (>= 1024px) with a fine pointer and
 *   only when the page is taller than the viewport.
 * - Uses 5 live candidate filaments below the reading head (chamfered foraging
 *   bifurcations for ANT/default, sinusoidal prefix-beam arcs for Moth) that
 *   converge into a single consolidated vermilion trail above it.
 * - Automatically detects sections (`main > section`) or article headings
 *   (`.article-body h2`) for click/keyboard navigation and hover pills.
 * - Pauses its animation frame loop when idle for zero resting CPU usage.
 */

(function () {
  'use strict'

  var PAD_TOP = 34
  var PAD_BOT = 28
  var LANES = [-1, -0.5, 0, 0.5, 1]
  var MIN_SCROLLABLE_PX = 80
  var LABEL_MIN_GAP_PX = 28

  var desktopMq = window.matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)')
  var reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)')

  var rail = null
  var svg = null
  var nodesEl = null
  var headEl = null
  var pctEl = null
  var readoutIdxEl = null
  var readoutLabelEl = null
  var gateBars = []
  var targets = []
  var nodeRefs = []

  var active = false
  var isHover = false
  var isDragging = false
  var pointerY = 0
  var hoverSpread = 0
  var smoothVel = 0
  var lastScrollY = window.scrollY
  var lastSvgKey = ''
  var lastW = 0
  var lastH = 0
  var rafId = 0
  var scrollStopTimer = 0
  var hoverLeaveTimer = 0
  var rootObserver = null
  var resizeObserver = null
  var resizeTimer = 0
  var lastBodyKey = ''

  function detectMode() {
    var explicit =
      (document.body && document.body.getAttribute('data-rail-mode')) ||
      (document.querySelector('main') && document.querySelector('main').getAttribute('data-rail-mode'))
    if (explicit === 'beam' || explicit === 'moth') return 'beam'
    if (explicit === 'foraging' || explicit === 'ant') return 'foraging'

    var path = window.location.pathname.toLowerCase()
    if (path.indexOf('/moth') !== -1) return 'beam'

    var title = (document.title || '').toLowerCase()
    if (title.indexOf('moth') !== -1 && path.indexOf('/models/moth') !== -1) return 'beam'

    return 'foraging'
  }

  function cleanLabel(text, maxLen) {
    var normalized = String(text || '')
      .replace(/[\u2011]/g, '-')
      .replace(/\s+/g, ' ')
      .replace(/[:.,;]+$/, '')
      .trim()
    if (!normalized) return ''
    if (normalized.length <= maxLen) return normalized
    var cut = normalized.slice(0, maxLen)
    var lastSpace = cut.lastIndexOf(' ')
    if (lastSpace > 10) cut = cut.slice(0, lastSpace)
    return cut.replace(/[:.,;\s-]+$/, '') + '…'
  }

  function slugify(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
  }

  function deriveSectionLabel(section, index) {
    var explicit = section.getAttribute('data-rail-label')
    if (explicit) return cleanLabel(explicit, 20)

    var id = (section.id || '').toLowerCase()
    if (index === 0 && (id === 'top' || section.classList.contains('hero'))) return 'Hero'
    if (id === 'lab') return 'The lab'
    if (id === 'about') return 'About'
    if (id === 'articles') return 'Articles'
    if (id === 'models') return 'Models'
    if (id === 'benchmarks') return 'Benchmarks'
    if (id === 'limits') return 'Limits'
    if (id === 'how') return 'How it works'
    if (id === 'paper') return 'Paper'
    if (id === 'try') return 'Try it'

    var eyebrow = section.querySelector('.eyebrow')
    if (eyebrow) {
      var eyeText = eyebrow.textContent.replace(/\/\/|✳/g, '').trim()
      if (eyeText && eyeText.length <= 18) return cleanLabel(eyeText, 18)
    }

    var heading = section.querySelector('h1, h2')
    if (heading) return cleanLabel(heading.textContent, 18)

    if (section.classList.contains('cta-section')) return 'Get started'
    return 'Section ' + String(index + 1).padStart(2, '0')
  }

  function collectTargets() {
    var main = document.querySelector('main')
    if (!main) return []

    // Article pages: build a live filament Table of Contents from body h2s
    var articleBody = main.querySelector('.article-body')
    if (articleBody) {
      var h2s = Array.prototype.slice.call(articleBody.querySelectorAll('h2'))
      if (h2s.length >= 2) {
        var usedIds = {}
        var list = []

        var topHeading = main.querySelector('h1')
        if (topHeading) {
          list.push({
            el: main,
            label: 'Intro',
            idx: '01',
          })
        }

        h2s.forEach(function (h2) {
          var rawText = (h2.textContent || '').trim()
          if (!rawText) return
          if (!h2.id) {
            var base = slugify(rawText) || 'section'
            var candidate = base
            var n = 2
            while (document.getElementById(candidate) || usedIds[candidate]) {
              candidate = base + '-' + n
              n += 1
            }
            h2.id = candidate
            usedIds[candidate] = true
          }
          list.push({
            el: h2,
            label: cleanLabel(rawText, 22),
            idx: String(list.length + 1).padStart(2, '0'),
          })
        })
        return list
      }
    }

    // Landing and model pages: collect direct semantic sections
    var sections = Array.prototype.slice.call(main.querySelectorAll(':scope > section'))
    if (sections.length >= 2) {
      return sections.map(function (section, index) {
        return {
          el: section,
          label: deriveSectionLabel(section, index),
          idx: String(index + 1).padStart(2, '0'),
        }
      })
    }

    // Fallback for index pages with multiple cards/items
    var indexItems = Array.prototype.slice.call(main.querySelectorAll('.index-item'))
    if (indexItems.length >= 2) {
      return indexItems.map(function (item, index) {
        var t = item.querySelector('.index-item-title')
        return {
          el: item,
          label: cleanLabel(t ? t.textContent : 'Item ' + (index + 1), 22),
          idx: String(index + 1).padStart(2, '0'),
        }
      })
    }

    return []
  }

  function createRailDom() {
    if (rail) return

    rail = document.createElement('aside')
    rail.className = 'site-rail'
    rail.id = 'site-rail'
    rail.setAttribute('role', 'scrollbar')
    rail.setAttribute('aria-label', 'Page position')
    rail.setAttribute('aria-controls', 'main')
    rail.setAttribute('aria-orientation', 'vertical')
    rail.setAttribute('aria-valuemin', '0')
    rail.setAttribute('aria-valuemax', '100')
    rail.setAttribute('aria-valuenow', '0')
    rail.setAttribute('hidden', '')

    rail.innerHTML =
      '<svg class="site-rail-svg" aria-hidden="true"></svg>' +
      '<div class="site-rail-nodes"></div>' +
      '<div class="site-rail-head" aria-hidden="true">' +
        '<div class="site-rail-readout">' +
          '<span class="site-rail-readout-idx"></span>' +
          '<span class="site-rail-readout-label"></span>' +
          '<span class="site-rail-pct">000%</span>' +
        '</div>' +
        '<div class="site-rail-gate">' +
          '<span class="site-rail-bar"></span>' +
          '<span class="site-rail-bar is-hot"></span>' +
          '<span class="site-rail-bar is-core"></span>' +
          '<span class="site-rail-bar is-hot"></span>' +
          '<span class="site-rail-bar"></span>' +
        '</div>' +
      '</div>'

    document.body.appendChild(rail)

    svg = rail.querySelector('.site-rail-svg')
    nodesEl = rail.querySelector('.site-rail-nodes')
    headEl = rail.querySelector('.site-rail-head')
    pctEl = rail.querySelector('.site-rail-pct')
    readoutIdxEl = rail.querySelector('.site-rail-readout-idx')
    readoutLabelEl = rail.querySelector('.site-rail-readout-label')
    gateBars = Array.prototype.slice.call(rail.querySelectorAll('.site-rail-bar'))

    rail.addEventListener('pointerenter', onPointerEnter)
    rail.addEventListener('pointerleave', onPointerLeave)
    rail.addEventListener('pointermove', onPointerMove)
    rail.addEventListener('pointerdown', onPointerDown)
    rail.addEventListener('pointerup', onPointerUp)
    rail.addEventListener('pointercancel', onPointerUp)
    rail.addEventListener('focusin', onFocusIn)
    rail.addEventListener('focusout', onFocusOut)
  }

  function buildNodes() {
    if (!nodesEl) return
    nodesEl.innerHTML = ''
    targets = collectTargets()

    nodeRefs = targets.map(function (t) {
      var wrap = document.createElement('div')
      wrap.className = 'site-rail-node'

      var btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'site-rail-dot-btn'
      btn.setAttribute('aria-label', 'Jump to ' + t.label)
      btn.innerHTML = '<span class="site-rail-dot"></span>'

      var label = document.createElement('button')
      label.type = 'button'
      label.className = 'site-rail-label'
      label.innerHTML =
        '<span class="site-rail-idx">' + escapeHtml(t.idx) + '</span>' +
        '<span class="site-rail-text">' + escapeHtml(t.label) + '</span>'

      function jump(event) {
        event.preventDefault()
        event.stopPropagation()
        scrollToTarget(t.el)
      }

      btn.addEventListener('click', jump)
      label.addEventListener('click', jump)

      wrap.appendChild(btn)
      wrap.appendChild(label)
      nodesEl.appendChild(wrap)

      return {
        el: t.el,
        idx: t.idx,
        label: t.label,
        wrap: wrap,
        labelEl: label,
        pct: 0,
        displayY: 0,
      }
    })

    computeSectionPositions()
  }

  function scrollToTarget(el) {
    var rect = el.getBoundingClientRect()
    var top = Math.max(0, window.scrollY + rect.top - 84)
    if (el.tagName === 'MAIN' || el.id === 'top') top = 0
    window.scrollTo({
      top: top,
      behavior: reducedMq.matches ? 'instant' : 'smooth',
    })
  }

  function computeSectionPositions() {
    var maxScroll = getMaxScroll()
    var docTop = 0
    nodeRefs.forEach(function (n, index) {
      if (index === 0 && (n.el.tagName === 'MAIN' || n.el.id === 'top')) {
        n.pct = 0
        return
      }
      var rect = n.el.getBoundingClientRect()
      docTop = window.scrollY + rect.top - 84
      n.pct = Math.max(0, Math.min(1, docTop / maxScroll))
    })
  }

  function getMaxScroll() {
    return Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
  }

  function buildLanePath(laneVal, startY, endY, cx, mode, maxSpread, headY, phase) {
    if (endY <= startY) return ''
    var steps = 28
    var pts = []
    for (var i = 0; i <= steps; i += 1) {
      var t = i / steps
      var y = startY + t * (endY - startY)
      var d = Math.max(0, y - headY)
      var ramp = Math.min(1, d / 92)
      var spreadFactor =
        ramp * (0.55 + 0.45 * Math.sin(y * 0.022 + phase + Math.abs(laneVal) * 2.1))

      if (mode === 'foraging') {
        var quant = Math.round(spreadFactor * 4) / 4
        spreadFactor = spreadFactor * 0.45 + quant * 0.55
      }

      var x = cx + laneVal * maxSpread * spreadFactor
      pts.push((i === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1))
    }
    return pts.join(' ')
  }

  function renderSvg(headY, mode, absV, w, h, scrollY) {
    var phase = mode === 'beam' && !reducedMq.matches ? scrollY * 0.008 : 0
    var key = [
      mode,
      w,
      h,
      headY.toFixed(1),
      absV.toFixed(2),
      hoverSpread.toFixed(2),
      isHover ? pointerY.toFixed(1) : '',
      phase.toFixed(2),
    ].join('|')

    if (key === lastSvgKey) return
    lastSvgKey = key

    var usable = Math.max(1, h - PAD_TOP - PAD_BOT)
    var endY = PAD_TOP + usable
    var cx = w / 2
    var maxSpread = 13 + hoverSpread * 11 + (reducedMq.matches ? 0 : absV * 5)
    var parts = []

    // Faint central spine behind everything
    parts.push(
      '<line x1="' + cx + '" y1="' + PAD_TOP + '" x2="' + cx + '" y2="' + endY +
      '" stroke="var(--rule)" stroke-opacity="0.45" stroke-width="1"/>',
    )

    // Diverging candidate filaments below the reading head (unexplored)
    LANES.forEach(function (lane) {
      var d = buildLanePath(lane, headY, endY, cx, mode, maxSpread, headY, phase)
      if (!d) return
      var isCenter = lane === 0
      var opacity = isCenter ? '0.95' : Math.abs(lane) === 0.5 ? '0.68' : '0.45'
      var stroke = isCenter ? 'var(--rule-strong)' : 'var(--rule-strong)'
      var dash = !isCenter && mode === 'foraging' ? ' stroke-dasharray="3 3"' : ''
      parts.push(
        '<path d="' + d + '" fill="none" stroke="' + stroke + '" stroke-opacity="' +
        opacity + '" stroke-width="' + (isCenter ? '1.35' : '1') + '"' + dash + '/>',
      )
    })

    // Subtle echo threads converging into the reading head just above it
    var mergeTop = Math.max(PAD_TOP, headY - 76)
    if (headY > mergeTop + 4) {
      var echoes = [-1, -0.5, 0.5, 1]
      echoes.forEach(function (lane) {
        var pts = []
        var steps = 10
        for (var i = 0; i <= steps; i += 1) {
          var t = i / steps
          var y = mergeTop + t * (headY - mergeTop)
          var env = Math.sin(t * Math.PI) * 0.45 * (1 + hoverSpread * 0.5)
          var x = cx + lane * maxSpread * env * 0.46
          pts.push((i === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1))
        }
        parts.push(
          '<path d="' + pts.join(' ') + '" fill="none" stroke="var(--signal-light)" ' +
          'stroke-width="0.9" opacity="' + (0.28 + hoverSpread * 0.25).toFixed(2) + '"/>',
        )
      })
    }

    // Consolidated committed vermilion trail above the reading head
    if (headY > PAD_TOP) {
      parts.push(
        '<line x1="' + cx + '" y1="' + PAD_TOP + '" x2="' + cx + '" y2="' + headY.toFixed(1) +
        '" stroke="var(--signal)" stroke-width="2.2" stroke-linecap="round"/>',
      )
    }

    // Fine pointer guide when hovered
    if (isHover && pointerY >= 0 && pointerY <= h) {
      parts.push(
        '<line x1="6" y1="' + pointerY.toFixed(1) + '" x2="' + (w - 6) + '" y2="' +
        pointerY.toFixed(1) + '" stroke="var(--signal-light)" stroke-width="1" opacity="0.65"/>',
      )
    }

    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h)
    svg.innerHTML = parts.join('')
  }

  function layoutNodeLabels(usable) {
    if (nodeRefs.length === 0) return

    // Compute natural Y positions from true percentages
    var positions = nodeRefs.map(function (n) {
      return PAD_TOP + n.pct * usable
    })

    // Gently spread overlapping hover labels vertically while staying inside rail bounds
    var labelYs = positions.slice()
    var maxY = PAD_TOP + usable
    for (var i = 1; i < labelYs.length; i += 1) {
      if (labelYs[i] - labelYs[i - 1] < LABEL_MIN_GAP_PX) {
        labelYs[i] = labelYs[i - 1] + LABEL_MIN_GAP_PX
      }
    }
    if (labelYs[labelYs.length - 1] > maxY) {
      labelYs[labelYs.length - 1] = maxY
      for (var j = labelYs.length - 2; j >= 0; j -= 1) {
        if (labelYs[j + 1] - labelYs[j] < LABEL_MIN_GAP_PX) {
          labelYs[j] = Math.max(PAD_TOP, labelYs[j + 1] - LABEL_MIN_GAP_PX)
        }
      }
    }

    nodeRefs.forEach(function (n, idx) {
      var dotY = positions[idx]
      var labelOffset = labelYs[idx] - dotY
      n.wrap.style.transform = 'translate3d(0, ' + dotY.toFixed(1) + 'px, 0)'
      n.labelEl.style.setProperty('--label-offset-y', labelOffset.toFixed(1) + 'px')
    })
  }

  function updateFrame() {
    rafId = 0
    if (!active || !rail) return

    var w = rail.clientWidth || 56
    var h = rail.clientHeight || Math.max(1, window.innerHeight - 72)
    var maxScroll = Math.max(1, getMaxScroll())
    var scrollY = Math.max(0, Math.min(maxScroll, window.scrollY))
    var pct = scrollY / maxScroll
    var pctNum = Math.round(pct * 100)
    var usable = Math.max(1, h - PAD_TOP - PAD_BOT)

    if (w !== lastW || h !== lastH) {
      lastW = w
      lastH = h
      computeSectionPositions()
      layoutNodeLabels(usable)
    }

    var dy = scrollY - lastScrollY
    lastScrollY = scrollY
    smoothVel += (dy - smoothVel) * 0.24
    if (Math.abs(smoothVel) < 0.08) smoothVel = 0
    var absV = Math.min(1, Math.abs(smoothVel) / 30)

    var targetSpread = isHover || isDragging ? 1 : 0
    hoverSpread += (targetSpread - hoverSpread) * (reducedMq.matches ? 1 : 0.2)
    if (Math.abs(targetSpread - hoverSpread) < 0.01) hoverSpread = targetSpread

    var headY = PAD_TOP + pct * usable
    headEl.style.transform = 'translate3d(0, ' + headY.toFixed(1) + 'px, 0)'
    pctEl.textContent = String(pctNum).padStart(3, '0') + '%'
    rail.setAttribute('aria-valuenow', String(pctNum))

    var mode = detectMode()

    // Gate bars pulse strictly proportional to scroll velocity
    gateBars.forEach(function (bar, i) {
      var base = i === 2 ? 9 : i === 1 || i === 3 ? 6 : 4
      var pulse =
        !reducedMq.matches && absV > 0.02
          ? Math.abs(Math.sin(scrollY * 0.06 + i * 1.1)) * absV * 5
          : 0
      bar.style.height = Math.min(12, base + pulse).toFixed(1) + 'px'
    })

    // Active section tracking
    var activeIdx = 0
    var triggerY = scrollY + window.innerHeight * 0.35
    nodeRefs.forEach(function (n, i) {
      var rect = n.el.getBoundingClientRect()
      var top = window.scrollY + rect.top
      if (i === 0 || triggerY >= top) activeIdx = i
    })

    var activeNode = nodeRefs[activeIdx]
    if (activeNode) {
      readoutIdxEl.textContent = activeNode.idx
      readoutLabelEl.textContent = activeNode.label
      readoutIdxEl.hidden = false
      readoutLabelEl.hidden = false
    } else {
      readoutIdxEl.textContent = ''
      readoutLabelEl.textContent = ''
      readoutIdxEl.hidden = true
      readoutLabelEl.hidden = true
    }

    nodeRefs.forEach(function (n, i) {
      n.wrap.classList.toggle('is-active', i === activeIdx)
      n.wrap.classList.toggle('is-visited', i < activeIdx)
    })

    renderSvg(headY, mode, absV, w, h, scrollY)

    // Keep animating only while velocity or hover interpolation is settling
    if (absV > 0.01 || Math.abs(targetSpread - hoverSpread) > 0.01) {
      scheduleFrame()
    }
  }

  function scheduleFrame() {
    if (!active || rafId) return
    rafId = window.requestAnimationFrame(updateFrame)
  }

  function scrollToClientY(clientY, instant) {
    var rect = rail.getBoundingClientRect()
    var usable = Math.max(1, rect.height - PAD_TOP - PAD_BOT)
    var t = Math.max(0, Math.min(1, (clientY - rect.top - PAD_TOP) / usable))
    var maxScroll = getMaxScroll()
    window.scrollTo({
      top: t * maxScroll,
      behavior: instant || reducedMq.matches ? 'instant' : 'smooth',
    })
  }

  function onScroll() {
    if (!active || !rail) return
    rail.classList.add('is-scrolling')
    window.clearTimeout(scrollStopTimer)
    scrollStopTimer = window.setTimeout(function () {
      if (rail) rail.classList.remove('is-scrolling')
    }, 420)
    scheduleFrame()
  }

  function onPointerEnter() {
    window.clearTimeout(hoverLeaveTimer)
    isHover = true
    rail.classList.add('is-hover')
    computeSectionPositions()
    layoutNodeLabels(Math.max(1, (rail.clientHeight || window.innerHeight - 72) - PAD_TOP - PAD_BOT))
    scheduleFrame()
  }

  function onPointerLeave() {
    if (isDragging) return
    window.clearTimeout(hoverLeaveTimer)
    hoverLeaveTimer = window.setTimeout(function () {
      if (!isDragging && !rail.matches(':focus-within')) {
        isHover = false
        rail.classList.remove('is-hover')
        scheduleFrame()
      }
    }, 80)
  }

  function onPointerMove(event) {
    var rect = rail.getBoundingClientRect()
    pointerY = Math.max(0, Math.min(rect.height, event.clientY - rect.top))
    if (isDragging) {
      scrollToClientY(event.clientY, true)
    }
    scheduleFrame()
  }

  function onPointerDown(event) {
    if (event.button !== 0) return
    if (event.target.closest('.site-rail-dot-btn') || event.target.closest('.site-rail-label')) {
      return
    }
    isDragging = true
    isHover = true
    rail.classList.add('is-dragging', 'is-hover')
    try {
      rail.setPointerCapture(event.pointerId)
    } catch {
      // Ignore if pointer capture is unavailable
    }
    scrollToClientY(event.clientY, true)
    scheduleFrame()
  }

  function onPointerUp(event) {
    if (!isDragging) return
    isDragging = false
    rail.classList.remove('is-dragging')
    try {
      rail.releasePointerCapture(event.pointerId)
    } catch {
      // Ignore if already released
    }
    if (!rail.matches(':hover') && !rail.matches(':focus-within')) {
      isHover = false
      rail.classList.remove('is-hover')
    }
    scheduleFrame()
  }

  function onFocusIn() {
    isHover = true
    rail.classList.add('is-hover')
    computeSectionPositions()
    layoutNodeLabels(Math.max(1, (rail.clientHeight || window.innerHeight - 72) - PAD_TOP - PAD_BOT))
    scheduleFrame()
  }

  function onFocusOut(event) {
    if (rail.contains(event.relatedTarget)) return
    if (!rail.matches(':hover') && !isDragging) {
      isHover = false
      rail.classList.remove('is-hover')
      scheduleFrame()
    }
  }

  function syncActivation() {
    var canShow = desktopMq.matches && getMaxScroll() > MIN_SCROLLABLE_PX
    var main = document.querySelector('main')
    if (!main) canShow = false

    if (canShow) {
      createRailDom()
      var sig =
        main.children.length +
        ':' +
        Math.round(document.documentElement.scrollHeight / 16) +
        ':' +
        window.innerHeight
      if (!active || sig !== lastBodyKey) {
        active = true
        lastBodyKey = sig
        document.documentElement.setAttribute('data-rail', 'on')
        rail.removeAttribute('hidden')
        buildNodes()
        lastW = rail.clientWidth || 56
        lastH = rail.clientHeight || Math.max(1, window.innerHeight - 72)
        layoutNodeLabels(Math.max(1, lastH - PAD_TOP - PAD_BOT))
      }
      scheduleFrame()
    } else if (active) {
      active = false
      isHover = false
      isDragging = false
      document.documentElement.removeAttribute('data-rail')
      if (rail) {
        rail.setAttribute('hidden', '')
        rail.classList.remove('is-hover', 'is-dragging', 'is-scrolling')
      }
    }
  }

  function scheduleSync() {
    window.clearTimeout(resizeTimer)
    resizeTimer = window.setTimeout(syncActivation, 90)
  }

  function init() {
    syncActivation()

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', scheduleSync, { passive: true })
    window.addEventListener('load', scheduleSync)
    desktopMq.addEventListener('change', scheduleSync)
    reducedMq.addEventListener('change', scheduleFrame)

    if ('ResizeObserver' in window) {
      resizeObserver = new ResizeObserver(scheduleSync)
      resizeObserver.observe(document.documentElement)
    }

    // Handle React landing page mounting asynchronously into #root
    var root = document.getElementById('root')
    if (root && !document.querySelector('main') && 'MutationObserver' in window) {
      rootObserver = new MutationObserver(function () {
        if (document.querySelector('main')) {
          rootObserver.disconnect()
          rootObserver = null
          scheduleSync()
        }
      })
      rootObserver.observe(root, { childList: true, subtree: true })
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init)
  } else {
    init()
  }
})()
