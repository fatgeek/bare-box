// SPDX-License-Identifier: MPL-2.0
const assert = require('node:assert/strict')
const { chromium, devices } = require('playwright')
const base = process.argv[2] || 'https://example.test/'

;(async () => {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage(devices['Pixel 5'])
    page.setDefaultTimeout(5000)
    if (!process.argv[2]) {
      // Serve the checked-in assets at a test origin without a web server.
      await page.route(base + '**', (route) => {
        const path = new URL(route.request().url()).pathname.slice(1)
        return route.fulfill({ path: 'web/' + (path || 'index.html') })
      })
    }
    const client = await page.context().newCDPSession(page)
    await client.send('Page.enable')
    await page.goto(base + '?review=1')
    const { data, errors } = await client.send('Page.getAppManifest')
    assert.deepEqual(errors, [])
    const manifest = JSON.parse(data)
    assert.equal(manifest.display, 'standalone')
    assert.equal(new URL(manifest.start_url, base).href, base)
    const { installabilityErrors } = await client.send('Page.getInstallabilityErrors')
    assert.deepEqual(installabilityErrors, [])
    const button = page.getByRole('button', { name: 'Install app' })
    const dialog = page.getByRole('dialog')
    for (const width of [320, 360, 390, 430, 640, 768]) {
      await page.setViewportSize({ width, height: 800 })
      assert(await button.isVisible())
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    }
    await page.click('#toolCards a:has-text("Print pricing")')
    await page.fill('#quantity', '4')
    await button.click()
    assert.match(await dialog.innerText(), /Chrome/)
    await page.click('.jumpbox .popTitle button')
    assert.equal(await page.inputValue('#quantity'), '4')

    // The browser's system prompt is outside the DOM. Simulate its single-use event.
    async function prompt(outcome) {
      const handled = await page.evaluate((outcome) => {
        const event = new Event('beforeinstallprompt', { cancelable: true })
        event.prompt = async () => {
          window.calls = (window.calls || 0) + 1
        }
        event.userChoice = Promise.resolve({ outcome })
        return !window.dispatchEvent(event)
      }, outcome)
      assert(handled)
      await button.click()
    }
    await prompt('dismissed')
    assert(await button.isVisible())
    await prompt('accepted')
    assert.equal(await page.evaluate(() => window.calls), 2)
    assert(!(await button.isVisible()))

    await page.addInitScript(() =>
      Object.defineProperty(navigator, 'userAgent', { value: 'iPhone' }),
    )
    await page.reload()
    await button.click()
    assert.match(await dialog.innerText(), /Add to Home Screen/)
    assert.match(await dialog.innerText(), /Open as Web App/)
    await page.click('.jumpbox .popTitle button')
    await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')))
    assert(!(await button.isVisible()))
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
    await page.reload()
    assert(!(await button.isVisible()))
    console.log(
      'Manifest, mobile layouts, install prompt, Safari instructions and standalone launch state passed.',
    )
  } finally {
    await browser.close()
  }
})()
