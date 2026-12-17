// SPDX-License-Identifier: MPL-2.0
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const base = process.argv[2] || 'file://' + process.cwd() + '/web/index.html'

;(async () => {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    const errors = []
    page.setDefaultTimeout(4000)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    await page.addInitScript(() =>
      Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' }),
    )
    await page.goto(base)
    const nav = page.locator('.navGroup a')
    const visible = page.locator('.toolCard:visible')
    const current = page.locator('.toolnav [aria-current]')
    const search = page.locator('.toolSearch input')
    const items = await nav.evaluateAll((links) => links.map((a) => [a.dataset.page, a.href]))
    assert.equal(new Set(items.map(([id]) => id)).size, items.length)
    assert.equal(await visible.count(), items.length)
    assert.deepEqual(
      await visible.locator('a').evaluateAll((links) => links.map((a) => a.href)),
      items.map(([, url]) => url),
    )
    await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())))
    for (const [id, url] of items) {
      await page.goto(url)
      await page.waitForSelector('.toolnav [aria-current][data-page="' + id + '"]')
      assert.equal(await nav.count(), items.length)
      assert.equal(await page.locator('h1:visible').count(), 1)
      assert.equal(new URL(page.url()).href, url)
    }
    await page.click('.toolnav [data-page=directory]')
    await visible.first().waitFor()
    await page.keyboard.press('/')
    assert(await search.evaluate((el) => el === document.activeElement))
    await search.fill('no_matching_tools')
    assert(await page.isVisible('#noTools'))
    await page.keyboard.press('Escape')
    assert.equal(await visible.count(), items.length)
    await search.fill('3mf-to-stl.html')
    assert.equal(await visible.count(), 1)
    assert.equal(await visible.locator('h2').innerText(), '3MF to STL')
    await search.fill('deadline')
    assert.equal(await visible.count(), 1)
    await page.keyboard.press('Enter')
    await page.waitForSelector('#inputs-finish-by')
    await page.goBack()
    await visible.first().waitFor()
    await page.click('#listView')
    await visible.first().locator('button').click()
    await page.reload()
    assert.equal(await page.getAttribute('#listView', 'aria-pressed'), 'true')
    await page.click('.toolnav [data-page=favorites]')
    await page.waitForSelector('#directory h1:text("Favorites")')
    assert.equal(await visible.count(), 1)
    await visible.first().locator('button').click()
    await page.click('#noTools button')
    await page.waitForSelector('#directory h1:text("3D printing tools")')
    for (const width of [320, 390, 580, 768, 1079, 1080, 1280, 1440]) {
      await page.setViewportSize({ width, height: 720 })
      await page.waitForFunction(
        () =>
          document.querySelector('.drawer').contains(document.querySelector('.sidebar')) ===
          innerWidth < 1080,
      )
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        String(width),
      )
    }
    await page.setViewportSize({ width: 375, height: 812 })
    await page.click('.mobileHead button')
    await page.keyboard.press('Escape')
    await page.locator('.drawer').waitFor({ state: 'hidden' })
    await page.click('.mobileHead button')
    await page.click('.drawer [data-page=pricing]')
    await page.fill('#quantity', '7')
    await page.click('.mobileHead button')
    await search.fill('leftover')
    await page.keyboard.press('Enter')
    await page.waitForSelector('#left')
    await page.click('.mobileHead button')
    assert.equal(await current.getAttribute('data-page'), 'leftover-filament')
    await page.click('.drawer [data-page=directory]')
    await visible.first().waitFor()

    if (!process.argv[2]) {
      // A slow calculator script must not swallow the first keystrokes on the directory.
      const startup = 'https://startup.test/'
      let resume
      const paused = new Promise((resolve) => { resume = resolve })
      await page.route(startup + '**', async (route) => {
        const file = new URL(route.request().url()).pathname.slice(1)
        if (file === 'cost.js') await paused
        return route.fulfill({ path: 'web/' + (file || 'index.html') })
      })
      await page.goto(startup, { waitUntil: 'commit' })
      await visible.first().waitFor()
      await page.keyboard.press('/')
      await page.keyboard.type('deadline')
      resume()
      await page.waitForLoadState()
      assert.equal(await search.inputValue(), 'deadline')
      assert.equal(await visible.count(), 1)
      // Model a removed tool, a new group with a long label, and a crowded rail.
      const host = 'https://example.test/'
      await page.route(host + '**', (route) => {
        const path = 'web/' + (new URL(route.request().url()).pathname.slice(1) || 'index.html')
        if (path !== 'web/catalog.js') return route.fulfill({ path })
        const original = require('node:fs').readFileSync(path, 'utf8')
        return route.fulfill({
          contentType: 'application/javascript',
          body:
            original +
            `
          toolCatalog.splice(toolCatalog.findIndex(item=>item.id==='finish-by'),1)
          for(let i=0;i<24;i++) toolCatalog.push({id:'sample'+i,href:'#sample'+i,group:'New tools',art:'pricing',name:'An unusually long title for a new calculator '+i,description:'Example'})
        `,
        })
      })
      await page.setViewportSize({ width: 1100, height: 690 })
      await page.goto(host + '#finish-by')
      await page.evaluate(() => document.fonts.ready)
      assert.equal(await current.getAttribute('data-page'), 'directory')
      assert.equal(await nav.count(), items.length + 23)
      assert.equal(await visible.count(), await nav.count())
      await nav.last().scrollIntoViewIfNeeded()
      assert(
        await page.evaluate(
          () =>
            document.querySelector('.sidebar').scrollTop > 0 &&
            document.documentElement.scrollWidth <= innerWidth,
        ),
      )
    }
    assert.deepEqual(errors, [])
    console.log(
      'Directory, sidebar, deep links, layout, search, favorites and mobile drawer passed.',
    )
  } finally {
    await browser.close()
  }
})()
