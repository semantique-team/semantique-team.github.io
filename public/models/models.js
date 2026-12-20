/* Behaviour for /models/ — the model directory and family pages.
 *
 * Progressive enhancement: the pages stay readable without this file.
 *   1. model switcher tabs (with keyboard nav, hidden panels, ?model= sync)
 *   2. hero specimen switcher on /models/ (ANT-4B vs Moth readout)
 *   3. directory type filter on /models/ (defaults to "all" — nothing hidden)
 *   4. entrance reveals (safe bottom threshold so nothing stays stuck hidden)
 *   5. scroll-linked caption beside the architecture diagram
 */

(function () {
  'use strict'

  /* ------------------------------------------------------- model switcher */

  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab[data-model]'))
  var panels = Array.prototype.slice.call(document.querySelectorAll('.model-panel'))

  function selectModel(slug, focus, syncUrl) {
    tabs.forEach(function (tab) {
      var on = tab.getAttribute('data-model') === slug
      tab.classList.toggle('is-active', on)
      tab.setAttribute('aria-selected', on ? 'true' : 'false')
      tab.tabIndex = on ? 0 : -1
      if (on && focus) tab.focus()
    })

    panels.forEach(function (panel) {
      var on = panel.getAttribute('data-model') === slug
      panel.classList.toggle('is-active', on)
      panel.hidden = !on
    })

    if (syncUrl && window.history && window.history.replaceState) {
      var url = new URL(window.location.href)
      url.searchParams.set('model', slug)
      window.history.replaceState(null, '', url.toString())
    }
  }

  tabs.forEach(function (tab, index) {
    tab.addEventListener('click', function () {
      selectModel(tab.getAttribute('data-model'), false, true)
    })

    tab.addEventListener('keydown', function (event) {
      var step = 0
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') step = 1
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') step = -1
      else if (event.key === 'Home') step = -index
      else if (event.key === 'End') step = tabs.length - 1 - index
      else return

      event.preventDefault()
      var next = tabs[(index + step + tabs.length) % tabs.length]
      selectModel(next.getAttribute('data-model'), true, true)
    })
  })

  if (tabs.length) {
    var requested = new URLSearchParams(window.location.search).get('model')
    var hasRequested =
      requested &&
      tabs.some(function (tab) {
        return tab.getAttribute('data-model') === requested
      })
    selectModel(hasRequested ? requested : tabs[0].getAttribute('data-model'), false, false)
  }

  /* ------------------------------------------------- hero specimen toggle */

  var specimenTabs = Array.prototype.slice.call(
    document.querySelectorAll('.specimen-tab[data-specimen]'),
  )
  var specimenPanels = Array.prototype.slice.call(
    document.querySelectorAll('.specimen-panel[data-specimen-panel]'),
  )

  function selectSpecimen(key, focus) {
    specimenTabs.forEach(function (tab) {
      var on = tab.getAttribute('data-specimen') === key
      tab.classList.toggle('is-active', on)
      tab.setAttribute('aria-selected', on ? 'true' : 'false')
      tab.tabIndex = on ? 0 : -1
      if (on && focus) tab.focus()
    })

    specimenPanels.forEach(function (panel) {
      var on = panel.getAttribute('data-specimen-panel') === key
      panel.classList.toggle('is-active', on)
      panel.hidden = !on
    })
  }

  specimenTabs.forEach(function (tab, index) {
    tab.addEventListener('click', function () {
      selectSpecimen(tab.getAttribute('data-specimen'), false)
    })

    tab.addEventListener('keydown', function (event) {
      var step = 0
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') step = 1
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') step = -1
      else if (event.key === 'Home') step = -index
      else if (event.key === 'End') step = specimenTabs.length - 1 - index
      else return

      event.preventDefault()
      var next = specimenTabs[(index + step + specimenTabs.length) % specimenTabs.length]
      selectSpecimen(next.getAttribute('data-specimen'), true)
    })
  })

  if (specimenTabs.length) {
    selectSpecimen(specimenTabs[0].getAttribute('data-specimen'), false)
  }

  /* ------------------------------------------------------ family filter */

  var filterButtons = Array.prototype.slice.call(
    document.querySelectorAll('.tab[data-family-filter]'),
  )
  var familyCards = Array.prototype.slice.call(
    document.querySelectorAll('.family-card[data-family-type]'),
  )

  function applyFilter(filter) {
    filterButtons.forEach(function (button) {
      var on = button.getAttribute('data-family-filter') === filter
      button.classList.toggle('is-active', on)
      button.setAttribute('aria-pressed', on ? 'true' : 'false')
    })

    familyCards.forEach(function (card) {
      var match = filter === 'all' || card.getAttribute('data-family-type') === filter
      card.hidden = !match
      if (match) {
        card.classList.add('is-in')
      }
    })
  }

  filterButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      applyFilter(button.getAttribute('data-family-filter'))
    })
  })

  if (filterButtons.length) {
    applyFilter('all')
  }

  /* ---------------------------------------------------------- entrances */

  var reveal = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'))

  function revealInView() {
    var vh = window.innerHeight || document.documentElement.clientHeight
    var nearBottom =
      window.scrollY + vh >= document.documentElement.scrollHeight - 40
    reveal.forEach(function (el) {
      if (el.classList.contains('is-in')) return
      var rect = el.getBoundingClientRect()
      if (nearBottom || rect.top < vh - 12) {
        el.classList.add('is-in')
      }
    })
  }

  if (!('IntersectionObserver' in window)) {
    reveal.forEach(function (el) {
      el.classList.add('is-in')
    })
  } else {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return
          entry.target.classList.add('is-in')
          observer.unobserve(entry.target)
        })
      },
      { rootMargin: '0px 0px -24px 0px', threshold: 0.01 },
    )
    reveal.forEach(function (el) {
      observer.observe(el)
    })
    window.addEventListener('scroll', revealInView, { passive: true })
    window.addEventListener('resize', revealInView, { passive: true })
    revealInView()
  }

  /* -------------------------------------------------------------- stage */

  var steps = Array.prototype.slice.call(document.querySelectorAll('.how-step'))
  var caption = document.querySelector('[data-stage-caption]')
  var captions = {
    encode: 'Encoding: one frozen decoder, two encoders.',
    score: 'Scoring: one logit per candidate, in a single forward pass.',
    route: 'Routing: a calibrated probability, then execute or escalate.',
  }

  if (steps.length && 'IntersectionObserver' in window) {
    var stepObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return
          var step = entry.target.getAttribute('data-step')
          steps.forEach(function (el) {
            el.classList.toggle('is-active', el === entry.target)
          })
          var text = entry.target.getAttribute('data-caption') || captions[step]
          if (caption && text) {
            caption.textContent = text
          }
        })
      },
      { rootMargin: '-20% 0px -30% 0px', threshold: 0.25 },
    )
    steps.forEach(function (el) {
      stepObserver.observe(el)
    })
  }
})()
