/* Lightweight figure zoom dialog for article pages. */

(function () {
  'use strict'

  var dialog = document.getElementById('figure-lightbox')
  if (!dialog || typeof dialog.showModal !== 'function') return

  var img = dialog.querySelector('.lightbox-img')
  var caption = dialog.querySelector('.lightbox-caption')
  var closeBtn = dialog.querySelector('.lightbox-close')
  var lastTrigger = null

  function openLightbox(trigger) {
    lastTrigger = trigger
    img.src = trigger.getAttribute('data-zoom-src') || ''
    img.alt = trigger.getAttribute('data-zoom-alt') || ''
    caption.textContent = img.alt
    dialog.showModal()
    if (closeBtn) closeBtn.focus()
  }

  document.querySelectorAll('.article-figure-btn[data-zoom-src]').forEach(function (button) {
    button.addEventListener('click', function () {
      openLightbox(button)
    })
  })

  if (closeBtn) {
    closeBtn.addEventListener('click', function () {
      dialog.close()
    })
  }

  dialog.addEventListener('click', function (event) {
    if (event.target === dialog) {
      dialog.close()
    }
  })

  dialog.addEventListener('close', function () {
    if (lastTrigger && typeof lastTrigger.focus === 'function') {
      lastTrigger.focus()
      lastTrigger = null
    }
  })
})()
