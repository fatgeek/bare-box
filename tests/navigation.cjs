// SPDX-License-Identifier: MPL-2.0
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs')
const base = process.argv[2] || pathToFileURL(process.cwd() + '/web/index.html').href

;(async () => {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
      colorScheme: 'light',
    })
    const errors = []
    page.setDefaultTimeout(5000)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    await page.addInitScript(() =>
      Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' }),
    )
    const visible = page.locator('.toolCard:visible')
    const search = page.locator('#toolQuery')
    const ready = (id) => page.waitForSelector('.bar[data-active="' + id + '"]')
    const tab = async (id) => {
      if (await page.isVisible('.bar.hasTool')) {
        await page.click('.wordmark')
        await ready('directory')
        if (id === 'directory') return
      }
      await page.click('.pages [data-page="' + id + '"]')
      await ready(id)
    }
    async function checkLayout(width) {
      await page.setViewportSize({ width, height: 800 })
      const { background, scheme, overflow } = await page.evaluate(async () => {
        await document.fonts.ready
        const root = document.documentElement
        return {
          background: root.style.backgroundColor,
          scheme: getComputedStyle(root).colorScheme,
          overflow: root.scrollWidth - innerWidth,
        }
      })
      assert.equal(background, 'rgb(16, 20, 22)')
      assert.match(scheme, /dark/)
      assert(overflow <= 0, page.url() + ' overflows at ' + width + 'px by ' + overflow)
    }
    async function checkIcons(entries, size) {
      const icons = await entries.evaluateAll((rows) =>
        Promise.all(rows.map(async (row) => {
          const id = row.dataset.tool || row.dataset.page
          const img = row.querySelector('img.toolIllustration')
          await img.decode()
          return [id, new URL(img.src).pathname, img.alt, img.width, img.height, img.naturalWidth]
        })),
      )
      assert(icons.length > 0)
      for (const [id, path, alt, width, height, natural] of icons) {
        assert(path.endsWith('/tool-icons/' + id + '.svg'), path)
        assert.deepEqual([alt, width, height, natural], ['', size, size, 48], id)
      }
    }
    const decodeImages = () =>
      page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())))
    await page.goto(base)
    await ready('directory')
    const items = await visible.evaluateAll((cards) =>
      cards.map((card) => [card.dataset.tool, card.querySelector('a').href]),
    )
    assert.equal(new Set(items.map(([id]) => id)).size, items.length)
    const catalog = await page.evaluate(() => toolCatalog.map((item) => item.id))
    assert.deepEqual(items.map(([id]) => id).sort(), catalog.filter((id) => id !== 'kumiko').sort())
    await checkIcons(visible, 48)
    await decodeImages()
    for (const width of [320, 390, 580, 768, 1079, 1080, 1280, 1440]) await checkLayout(width)
    for (const [id, url] of items) {
      await page.goto(url)
      await ready(id)
      assert.equal(await page.locator('h1:visible').count(), 1, id)
      assert.equal(page.url(), url)
      for (const width of [320, 390, 1280]) await checkLayout(width)
      await page.click('.switcher')
      assert.equal(await page.getAttribute('.toolnav [aria-current]', 'data-page'), id)
      const links = page.locator('.toolnav a')
      assert.equal(await links.count(), catalog.length)
      await checkIcons(links, 32)
      await page.keyboard.press('Escape')
      await page.locator('.jumpbox').waitFor({ state: 'hidden' })
    }
    await tab('directory')
    await page.keyboard.press('/')
    assert(await search.evaluate((el) => el === document.activeElement))
    await search.fill('no_matching_tools')
    assert(await page.isVisible('#noTools'))
    await page.keyboard.press('Escape')
    assert.equal(await visible.count(), items.length)
    await search.fill('3mf-to-stl.html')
    assert.equal(await visible.count(), 1)
    assert.equal(await visible.locator('h3').innerText(), '3MF to STL')
    await search.fill('deadline')
    assert.equal(await visible.count(), 1)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await page.waitForSelector('#inputs-finish-by')
    await page.goBack()
    await ready('directory')
    await page.click('#listView')
    await checkIcons(visible, 32)
    await visible.first().locator('button').click()
    await page.reload()
    await page.waitForSelector('#toolCards.compact')
    await tab('favorites')
    assert.equal(await visible.count(), 1)
    await checkIcons(visible, 32)
    await visible.first().locator('button').click()
    await page.click('#noTools button')
    await ready('directory')
    await page.click('#gridView')
    await checkLayout(375)
    await page.click('[data-tool=pricing] a')
    await page.fill('#quantity', '7')
    await page.keyboard.press('Control+k')
    await page.fill('#jumpInput', 'scale calculator')
    await page.keyboard.press('Enter')
    await ready('scale')
    const result = page.locator('#results-scale .bigValue')
    assert.equal(await result.innerText(), '152.4%')
    await page.click('#swapSize')
    assert.equal(await result.innerText(), '65.6168%')
    await page.fill('#fromSize', '0')
    assert.equal(await page.getAttribute('#fromSize', 'aria-invalid'), 'true')
    await page.fill('#fromSize', '2')
    await page.selectOption('#fromSizeUnit', 'cm')
    assert.equal(await result.innerText(), '250%')
    await page.click('.switcher')
    await page.click('.toolnav [data-page=pricing]')
    assert.equal(await page.inputValue('#quantity'), '7')
    await tab('recent')
    await checkIcons(visible, 48)
    assert.equal(await visible.first().getAttribute('data-tool'), 'pricing')
    await page.click('.bookHead button')
    assert.equal(await visible.count(), 0)
    await tab('models')
    await decodeImages()
    assert.equal(await page.locator('#modelList a[download]').count(), 11)
    for (const width of [1280, 390, 320]) await checkLayout(width)
    await page.keyboard.press('/')
    await page.keyboard.type('tray')
    assert.equal(await page.locator('#modelList article:visible').count(), 1)
    await page.fill('#modelQuery', 'leaf')
    assert.equal(await page.locator('#modelList article:visible').count(), 0)
    assert.equal(await page.locator('#box a, #designView a').count(), 0)
    await page.keyboard.press('Enter')
    await page.waitForSelector('#designView[open] img')
    await checkLayout(320)
    await page.keyboard.press('Escape')
    await page.click('#saveBox')
    await tab('favorites')
    assert.equal(await visible.first().getAttribute('data-tool'), 'kumiko')
    await checkIcons(visible, 48)
    await tab('directory')
    await search.fill('kumiko')
    await search.press('Enter')
    await ready('models')
    assert.equal(new URL(page.url()).hash, '#box')
    await page.click('#previewBox')
    await page.click('#designView button')
    assert(await page.isHidden('#designView'))

    // The directory can hand off a file before pricing has loaded.
    await page.goto(base)
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('#pickJob')])
    await chooser.setFiles({
      name: 'sample.gcode',
      mimeType: 'text/plain',
      buffer: Buffer.from(';TIME:3650\n;Filament used: 2m\n'),
    })
    await ready('pricing')
    assert.equal(await page.inputValue('#sliceMass'), '5.97')
    await page.click('#sliceForm .primary')
    await page.waitForSelector('#transfer')
    assert.equal(await page.inputValue('#hours'), '1')
    assert.equal(await page.inputValue('#name'), 'sample')

    if (!process.argv[2]) {
      // Directory, search and first paint are independent of calculator scripts.
      const startup = 'https://startup.test/'
      let resume,
        requested = false
      const paused = new Promise((resolve) => {
        resume = resolve
      })
      await page.route(startup + '**', async (route) => {
        const file = new URL(route.request().url()).pathname.slice(1)
        if (file === 'cost.js') {
          requested = true
          await paused
        }
        return route.fulfill({ path: 'web/' + (file || 'index.html') })
      })
      await page.goto(startup)
      await page.keyboard.press('/')
      await page.keyboard.type('deadline')
      assert.equal(await search.inputValue(), 'deadline')
      assert.equal(await visible.count(), 1)
      assert.equal(requested, false)
      await page.keyboard.press('Enter')
      await page.waitForSelector('#loadingTool')
      await checkLayout(390)
      await page.goBack()
      await ready('directory')
      resume()
      await page.waitForFunction(() => typeof tools !== 'undefined')
      await search.fill('')
      await page.click('[data-tool=pricing] a')
      await ready('pricing')

      // Simulate a removed tool and a large new group with long labels.
      const host = 'https://example.test/'
      await page.route(host + '**', (route) => {
        const path = 'web/' + (new URL(route.request().url()).pathname.slice(1) || 'index.html')
        if (/^web\/tool-icons\/sample\d+\.svg$/.test(path))
          return route.fulfill({ path: 'web/tool-icons/pricing.svg' })
        if (path !== 'web/catalog.js') return route.fulfill({ path })
        const original = fs.readFileSync(path, 'utf8')
        return route.fulfill({
          contentType: 'application/javascript',
          body:
            original +
            `
          toolCatalog.splice(toolCatalog.findIndex(item=>item.id==='finish-by'),1)
          for(let i=0;i<24;i++) toolCatalog.push({id:'sample'+i,href:'#sample'+i,group:'New tools',name:'An unusually long title for a new calculator '+i,description:'Example'})
        `,
        })
      })
      await page.goto(host + '#finish-by')
      await ready('directory')
      assert.equal(await visible.count(), items.length + 23)
      for (const width of [1100, 320]) await checkLayout(width)
      await visible.last().scrollIntoViewIfNeeded()
      assert(await page.evaluate(() => scrollY > 0))
    }
    assert.deepEqual(errors, [])
    console.log(
      'Directory, deep links, responsive layout, search, bookmarks, models, scale and quick switching passed.',
    )
  } finally {
    await browser.close()
  }
})()
