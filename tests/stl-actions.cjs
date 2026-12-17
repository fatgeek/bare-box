// SPDX-License-Identifier: MPL-2.0
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { chromium, devices } = require('playwright')
const base = process.argv[2] || 'file://' + process.cwd() + '/web/index.html'
const endpoint = 'https://slicer.printables.com/import'
const model = endpoint + '/temp/test-file/fit.stl'

;(async () => {
  const browser = await chromium.launch()
  try {
    const context = await browser.newContext()
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    const web = page.locator('[data-slicer="web"]')
    const desktop = page.locator('[data-slicer="desktop"]')
    const status = page.locator('.slicerStatus')
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(base + '#fit-gauge')
    await page.fill('#pin', '7.25')

    // Inspect the upload without contacting Printables or starting a desktop application.
    await page.evaluate(() => {
      window.requests = []
      window.fetch = async (url, options) => {
        const form = options.body
        const file = form.get('file')
        window.requests.push({
          url,
          method: options.method,
          credentials: options.credentials,
          referrer: options.referrerPolicy,
          accept: options.headers.Accept,
          fields: [...form.keys()],
          type: file.type,
          name: file.name,
          size: file.size,
        })
        window.upload = file
        window.signal = options.signal
        return new Promise((resolve) => {
          window.reply = (file_url, status) =>
            resolve(new Response(JSON.stringify({ file_url }), { status }))
        })
      }
      document.addEventListener('click', (e) => {
        if (!e.target.matches('.slicerStatus a')) return
        e.preventDefault()
        window.opened = e.target.href
      })
    })
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#downloadGauge'),
    ])
    const bytes = readFileSync(await download.path())
    assert.equal(await page.evaluate(() => window.requests.length), 0)
    await web.click()
    assert(await desktop.isDisabled())
    assert.deepEqual(await page.evaluate(() => window.requests), [
      {
        url: endpoint,
        method: 'POST',
        credentials: 'omit',
        referrer: 'no-referrer',
        accept: 'application/json',
        fields: ['file'],
        type: 'model/stl',
        name: download.suggestedFilename(),
        size: bytes.length,
      },
    ])
    const encoded = await page.evaluate(async () => {
      const reader = new FileReader()
      const loaded = new Promise((resolve) => (reader.onload = () => resolve(reader.result)))
      reader.readAsDataURL(window.upload)
      return loaded
    })
    assert.deepEqual(Buffer.from(encoded.split(',')[1], 'base64'), bytes)
    const reply = (file_url, status = 200) =>
      page.evaluate(([url, code]) => window.reply(url, code), [file_url, status])
    await reply(model)
    const link = status.locator('a')
    await link.waitFor()
    const dest = new URL(await page.evaluate(() => window.opened))
    assert.equal(dest.origin + dest.pathname, 'https://www.printables.com/slice')
    assert.equal(dest.searchParams.get('file_url'), model)
    assert.equal(dest.searchParams.get('file_name'), download.suggestedFilename())
    assert.equal(await link.getAttribute('target'), '_blank')
    assert.match(await link.getAttribute('rel'), /noreferrer/)
    await desktop.click()
    await reply(endpoint + '/temp/test.stl')
    await link.waitFor()
    const native = new URL(await page.evaluate(() => window.opened))
    assert.equal(native.protocol, 'prusaslicer:')
    assert.equal(native.host, 'open')
    assert.equal(native.searchParams.get('file'), endpoint + '/temp/test.stl')

    for (const [url, code] of [
      ['https://example.invalid/import/temp/test.stl', 200],
      ['', 413],
    ]) {
      await web.click()
      await reply(url, code)
      await page.waitForFunction(() =>
        document.querySelector('.slicerStatus').textContent.includes('Try again'),
      )
      assert.equal(await link.count(), 0)
      assert(await web.isEnabled())
    }
    await web.click()
    await page.fill('#increment', '0')
    assert(await page.evaluate(() => window.signal.aborted))
    await reply(model)
    assert.equal(await link.count(), 0)
    assert(!(await web.isVisible()))
    assert.deepEqual(errors, [])

    const phone = await browser.newPage(devices['iPhone 13'])
    await phone.goto(base + '#fit-gauge')
    await phone.waitForSelector('[data-slicer="web"]')
    assert(!(await phone.isVisible('[data-slicer="desktop"]')))
    assert(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    console.log(
      'Local STL, identical upload, both slicer links, mobile layout, cancellation and failures passed.',
    )
  } finally {
    await browser.close()
  }
})()
