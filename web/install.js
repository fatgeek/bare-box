// SPDX-License-Identifier: MPL-2.0
'use strict'
;(() => {
  if (location.protocol === 'file:' || window.top !== window) return

  const button = document.getElementById('install')
  const standalone = matchMedia(
    '(display-mode: standalone), (display-mode: window-controls-overlay)',
  )
  const apple =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const android = /Android/.test(navigator.userAgent)
  let promptEvent = null
  let installed = false

  function update() {
    button.hidden =
      installed || standalone.matches || navigator.standalone || !(promptEvent || apple || android)
  }

  // Browsers decide when to offer installation. Each event can be used only once.
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    promptEvent = event
    update()
  })
  window.addEventListener('appinstalled', () => {
    installed = true
    promptEvent = null
    update()
  })
  standalone.addEventListener('change', update)
  window.addEventListener('pageshow', update)

  button.addEventListener('click', async () => {
    if (!promptEvent) {
      toolMenu.info('Install Bare Box', document.getElementById(apple ? 'installApple' : 'installAndroid').innerHTML)
      return
    }

    const event = promptEvent
    promptEvent = null
    button.disabled = true
    try {
      await event.prompt()
      const choice = await event.userChoice
      if (choice.outcome === 'accepted') installed = true
    } catch {
      const steps = apple ? 'installApple' : android ? 'installAndroid' : null
      toolMenu.info(
        'Install Bare Box',
        steps
          ? document.getElementById(steps).innerHTML
          : '<p>Open the browser menu and choose Install Bare Box, or use the install icon in the address bar.</p>',
      )
    } finally {
      button.disabled = false
      update()
    }
  })
  update()
})()
