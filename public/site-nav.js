/* Mobile navigation toggle for the static pages (articles, models).
 * The landing page implements the same pattern in React. */

(function () {
  'use strict'

  var header = document.querySelector('.site-header')
  var toggle = header && header.querySelector('.nav-toggle')
  if (!header || !toggle) return

  function setOpen(open) {
    header.classList.toggle('nav-open', open)
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false')
  }

  toggle.addEventListener('click', function () {
    setOpen(!header.classList.contains('nav-open'))
  })

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && header.classList.contains('nav-open')) {
      setOpen(false)
      toggle.focus()
    }
  })

  document.addEventListener('click', function (event) {
    if (header.classList.contains('nav-open') && !header.contains(event.target)) {
      setOpen(false)
    }
  })

  header.querySelectorAll('.site-nav a').forEach(function (link) {
    link.addEventListener('click', function () {
      setOpen(false)
    })
  })

  var desktop = window.matchMedia('(min-width: 761px)')
  desktop.addEventListener('change', function (event) {
    if (event.matches) setOpen(false)
  })
})()
