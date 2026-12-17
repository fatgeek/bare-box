// SPDX-License-Identifier: MPL-2.0
'use strict'

// The local download and both slicer destinations use the same freshly generated File.
// https://slicer.printables.com/developers/import
function stlActions(tool, createFile) {
  const root = tool.querySelector('.extras')
  root.innerHTML = `
    <button type="button" class="primary" id="downloadGauge">Download STL</button>
    <p class="note">Generated on this device. Import in millimeters.</p>
    <div class="slicerChoices">
      <button type="button" class="compact" data-slicer="web" aria-describedby="slicerNote">Open in EasyPrint</button>
      <button type="button" class="compact" data-slicer="desktop" aria-describedby="slicerNote">Open in PrusaSlicer</button>
    </div>
    <p class="note" id="slicerNote">Opening a slicer uploads this STL to Printables. The link expires in 30 minutes.</p>
    <p class="note slicerStatus" role="status"></p>`
  const status = root.querySelector('.slicerStatus')
  const buttons = root.querySelectorAll('[data-slicer]')
  const ua = navigator.userAgent
  const mobile =
    /Android|iPhone|iPad|iPod|CrOS/i.test(ua) ||
    (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  root.querySelector('[data-slicer="desktop"]').hidden = mobile
  root.querySelector('#downloadGauge').onclick = () => {
    const file = createFile()
    tools.download(file, file.name)
  }

  let pending
  let expiry
  function reset() {
    pending?.abort()
    pending = null
    clearTimeout(expiry)
    status.replaceChildren()
    for (const button of buttons) button.disabled = false
  }

  // Editing the dimensions or leaving the tool invalidates any previous model.
  tool.addEventListener('input', reset)
  window.addEventListener('hashchange', () => {
    if (tool.hidden) reset()
  })

  async function openSlicer(event) {
    const desktop = event.currentTarget.dataset.slicer === 'desktop'
    reset()
    const controller = new AbortController()
    pending = controller
    const timeout = setTimeout(() => controller.abort(), 60000)
    for (const button of buttons) button.disabled = true
    status.textContent = 'Sending the STL to Printables…'
    try {
      const body = new FormData()
      const file = createFile()
      body.append('file', file)
      const response = await fetch('https://slicer.printables.com/import', {
        method: 'POST',
        headers: { Accept: 'application/json' },
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
        signal: controller.signal,
        body,
      })
      if (!response.ok) throw new Error('Import failed')
      const result = await response.json()
      if (pending !== controller) return

      // Only pass a temporary Printables STL to a known slicer destination.
      const model = new URL(result.file_url)
      if (
        model.origin !== 'https://slicer.printables.com' ||
        !/^\/import\/temp\/(?:[\w-]+\/)?[\w.-]+\.stl$/i.test(model.pathname) ||
        model.username ||
        model.password ||
        model.search ||
        model.hash
      )
        throw new Error('Unexpected model URL')

      const link = document.createElement('a')
      const url = new URL(desktop ? 'prusaslicer://open' : 'https://www.printables.com/slice')
      url.searchParams.set(desktop ? 'file' : 'file_url', model.href)
      if (!desktop) {
        url.searchParams.set('file_name', file.name)
        link.target = '_blank'
      }
      link.rel = 'noopener noreferrer'
      link.href = url.href
      link.textContent = desktop ? 'Launch PrusaSlicer' : 'Open EasyPrint in a new tab'
      status.replaceChildren('STL ready. ', link, '.')
      expiry = setTimeout(() => status.replaceChildren(), 30 * 60 * 1000)
      link.click()
    } catch {
      if (pending === controller) {
        status.textContent =
          'Couldn’t send the STL to Printables. Try again or download it instead.'
      }
    } finally {
      clearTimeout(timeout)
      if (pending === controller) {
        pending = null
        for (const button of buttons) button.disabled = false
      }
    }
  }
  for (const button of buttons) button.onclick = openSlicer
}
