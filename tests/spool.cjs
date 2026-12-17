// SPDX-License-Identifier: MPL-2.0
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const base = process.argv[2] || 'file://' + process.cwd() + '/web/index.html'

;(async () => {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ hasTouch: true })
    page.setDefaultTimeout(3500)
    const problems = []
    page.on('pageerror', (e) => problems.push(e.message))
    page.on('request', (request) => {
      if (new URL(request.url()).origin !== new URL(base).origin) problems.push('Offsite request')
    })
    await page.goto(base + '#spool-check')
    const search = page.getByRole('combobox', { name: 'Manufacturer' })
    const tare = page.locator('#tare')
    const sources = page.locator('#spoolInfo a')
    const options = page.locator('#spoolMatches li')
    const answer = page.locator('#results-spool-check .answer')
    const data = await page.evaluate(() => spoolWeights)
    const brands = new Set(data.map((s) => s.brand))
    assert(brands.size >= 17)
    assert.equal(new Set(data.map((s) => s.brand + ':' + s.model)).size, data.length)

    for (const row of data) {
      const [a, b] = row.sources
      assert.equal(row.sources.length, 2)
      assert.notEqual(new URL(a[2]).hostname, new URL(b[2]).hostname)
      assert(Math.abs(a[1] - b[1]) <= 3)
      assert(row.grams >= Math.min(a[1], b[1]) && row.grams <= Math.max(a[1], b[1]))
      await search.fill(row.brand.toLowerCase().replaceAll(' ', ''))
      const option = options.filter({ hasText: row.model }).filter({ hasText: row.brand })
      await option.click()
      assert.equal(await tare.inputValue(), String(row.grams))
      assert.equal(await sources.count(), 2)
      assert.deepEqual(
        await sources.evaluateAll((links) => links.map((a) => a.href)),
        row.sources.map((s) => s[2]),
      )
      assert((await answer.innerText()).includes(485 - row.grams + ' g'))
    }

    await search.fill('PRUSA NFC')
    await search.press('Enter')
    assert.equal(await tare.inputValue(), '278')
    assert.match(await answer.innerText(), /58 g short/)
    await search.fill('prusa')
    assert.equal(await tare.inputValue(), '')
    assert.equal(await sources.count(), 0)
    await search.press('ArrowDown')
    await search.press('Enter')
    assert.equal(await tare.inputValue(), '193')
    assert.match(await answer.innerText(), /27 g left/)
    await search.fill('unlisted company')
    assert.equal(await options.count(), 1)
    await search.press('Escape')
    assert.equal(await search.getAttribute('aria-expanded'), 'false')
    await search.press('ArrowUp')
    await search.press('Enter')
    assert.equal(await tare.inputValue(), '')
    assert.equal(await page.evaluate(() => document.activeElement.id), 'tare')
    await tare.fill('220')
    assert.match(await answer.innerText(), /0 g left/)

    await page.click('#inputs-spool-check summary')
    await page.fill('#spoolName', 'Measured')
    await page.click('#saveTare')
    await search.fill('bbl')
    await search.press('Enter')
    assert.equal(await page.inputValue('#savedSpool'), '')
    await page.selectOption('#savedSpool', '0')
    assert.equal(await tare.inputValue(), '220')
    assert.equal(await search.inputValue(), '')
    assert.equal(await sources.count(), 0)
    await search.fill('sunlu')
    await search.press('Enter')
    assert.equal(await tare.inputValue(), '216')
    assert.match(await answer.innerText(), /Close call/)
    await tare.fill('500')
    assert.equal(await search.inputValue(), '')
    assert.equal(await sources.count(), 0)
    assert.match(await answer.innerText(), /cannot weigh/)
    for (const width of [320, 390, 768, 1024]) {
      await page.setViewportSize({ width, height: 810 })
      await search.fill('rapid pla plus')
      await options.first().tap()
      assert.equal(await tare.inputValue(), '154')
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.tap('#manualSpool')
      assert.equal(await tare.inputValue(), '')
      assert.match(await answer.innerText(), /Select a spool/)
    }
    assert.deepEqual(problems, [])
    console.log(
      `Spool Check passed for ${data.length} profiles across ${brands.size} brands, manual weights, keyboard and touch.`,
    )
  } finally {
    await browser.close()
  }
})()
