// SPDX-License-Identifier: MPL-2.0
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const url = process.argv[2] || 'file://' + process.cwd() + '/web/index.html'
;(async () => {
  const browser = await chromium.launch()
  const errors = []
  try {
    const p = await browser.newPage({
      viewport: { width: 1280, height: 1000 },
      permissions: ['clipboard-read', 'clipboard-write'],
    })
    p.setDefaultTimeout(4000)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text())
    })
    const external = []
    p.on('request', (req) => {
      if (new URL(req.url()).origin !== new URL(url).origin) external.push(req.url())
    })
    await p.goto(url + '#pricing')
    await p.evaluate(() => document.fonts.ready)
    const content = (id) => p.textContent('#' + id)
    assert.equal(await content('total'), '$20.68')
    assert.equal(await p.inputValue('#feeExample'), 'etsy')
    assert.equal(await p.locator('#paper').count(), 0)
    await p.evaluate(() => window.dispatchEvent(new Event('beforeprint')))
    assert.match(await content('paper'), /20.68/)
    await p.evaluate(() => window.dispatchEvent(new Event('afterprint')))
    assert.equal(await p.locator('#paper').count(), 0)
    const shares = () =>
      p
        .locator('#lines span')
        .evaluateAll((nodes) => nodes.map((el) => Number(el.style.getPropertyValue('--share'))))
    assert(Math.abs((await shares()).reduce((sum, n) => sum + n, 0) - 1) < 1e-9)
    await p.click('#math')
    assert.match(await content('content'), /12.26/)
    await p.keyboard.press('Escape')
    await p.fill('#offer', '12')
    assert.match(await content('verdict'), /1.65 loss/)
    // eBay's lower fixed fee and taxed total apply to its preset only.
    await p.selectOption('#feeExample', 'ebay')
    await p.fill('#offer', '9.99')
    await p.fill('#extras', '0')
    assert.match(await content('verdict'), /2.93 loss/)
    await p.fill('#tax', '8')
    assert.equal(await p.inputValue('#feeExample'), 'ebay')
    assert.match(await content('verdict'), /3.14 loss/)
    await p.click('#math')
    assert.match(await content('content'), /with tax × 13.6% \+ \$0.40/)
    await p.keyboard.press('Escape')
    await p.fill('#fixed', '0.41')
    assert.equal(await p.inputValue('#feeExample'), '')
    assert.match(await content('verdict'), /3.04 loss/)
    await p.selectOption('#feeExample', 'etsy')
    await p.fill('#extras', '1.00')
    await p.fill('#offer', '12')
    assert.equal(await content('total'), '$20.68')
    assert.match(await content('verdict'), /1.65 loss/)
    await p.fill('#tax', '0')
    await p.evaluate(() => scrollTo(0, document.body.scrollHeight))
    await p.click('#more')
    await p.click('#batch')
    assert.equal(await content('material'), '$2.75')
    await p.fill('#quantity', '10')
    assert.equal(await content('total'), '$20.70')
    await p.click('#single')
    assert.equal(await content('material'), '$27.50')
    for (const [field, value] of [
      ['hours', '-1'],
      ['minutes', '60'],
      ['failure', '100'],
      ['margin', '92'],
      ['grams', ''],
    ]) {
      const input = p.locator('#' + field)
      const old = await input.inputValue()
      await input.fill(value)
      assert(await p.isDisabled('#copy'))
      assert.equal(await content('total'), '—')
      assert((await shares()).every((n) => n === 0))
      await input.fill(old)
      assert(!(await p.isDisabled('#copy')))
    }
    await p.fill('#name', 'Cable clips')
    await p.fill('#kg', '21,50')
    await p.selectOption('#currency', 'EUR')
    await p.check('#remember')
    await p.click('#copy')
    const txt = await p.evaluate(() => navigator.clipboard.readText())
    assert.match(txt, /Cable clips/)
    assert.match(txt, /EUR/)
    assert.doesNotMatch(txt, /profit|fee|margin|cost|offer/i)
    assert.ok((await p.pdf()).length > 0)
    await p.reload()
    assert.equal(await p.inputValue('#name'), 'Spiral vase')
    assert.equal(await p.inputValue('#kg'), '21.50')
    await p.click('#reset')
    await p.click('#confirm')
    assert.equal(await content('total'), '$20.68')
    await p.setViewportSize({ width: 390, height: 844 })
    await p.evaluate(() => scrollTo(0, 0))
    await p.click('.mobile')
    assert(await p.locator('#total').evaluate((e) => e.getBoundingClientRect().top < 200))
    await p.click('#print', { trial: true })
    assert.deepEqual(external, [])
    assert.deepEqual(errors, [])
    console.log('Browser quote, batch, offer, validation, storage, reset, copy and mobile passed.')
  } finally {
    await browser.close()
  }
})()
