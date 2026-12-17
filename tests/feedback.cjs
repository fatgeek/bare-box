// SPDX-License-Identifier: MPL-2.0
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const host = 'https://example.test/'
;(async () => {
  const b = await chromium.launch({ args: ['--disable-gpu'] })
  try {
    const p = await b.newPage()
    p.setDefaultTimeout(5000)
    const errors = []
    const posts = []
    p.on('pageerror', (e) => errors.push(e.message))
    await p.addInitScript(() => Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' }))
    await p.route(host + '**', (route) => {
      let file = new URL(route.request().url()).pathname.slice(1) || 'index.html'
      if (!file.includes('.')) file += '.html'
      if (!file.endsWith('.html')) return route.fulfill({ path: 'web/' + file })
      const html = fs.readFileSync('web/' + file, 'utf8')
      return route.fulfill({
        contentType: 'text/html',
        body: html.replace(
          '</head>',
          '<link rel="stylesheet" href="/feedback.css"><script defer src="/feedback.js" data-feedback="/api/feedback"></script></head>',
        ),
      })
    })
    await p.route(host + 'api/feedback', (r) => {
      posts.push([r.request().postDataJSON(), r.request().headers()])
      return posts.length === 1
        ? r.abort()
        : posts.length === 2
          ? r.fulfill({ status: 429, body: '{}' })
          : r.fulfill({ json: { ok: true } })
    })
    for (const slug of [
      '',
      '#pricing',
      '#spool-check',
      '#finish-by',
      '#kit-planner',
      '#purge-cost',
      '#fit-gauge',
      'tools/leftover-filament',
      'tools/3mf-to-stl',
      'materials/pla-vs-petg',
      'troubleshooting/stringing',
      'reference/heat-set-inserts',
    ]) {
      await p.goto(host + slug)
      await p.evaluate(() => document.fonts.ready)
      for (const width of [1440, 390, 320]) {
        await p.setViewportSize({ width, height: width === 1440 ? 900 : 740 })
        await p.waitForFunction(
          () =>
            document.querySelector('.drawer').contains(document.querySelector('.sidebar')) ===
            innerWidth < 1080,
        )
        if (width < 1080) await p.click('.mobileHead button')
        await p.click('.sidebar .feedbackLink')
        await p.waitForSelector('.feedback[open]')
        assert.equal(
          await p.inputValue('.feedback select'),
          slug.split('/').pop().replace('#', '') || 'general',
        )
        assert(await p.isHidden('.drawer'))
        assert(
          await p.evaluate(
            () =>
              document.documentElement.scrollWidth <= innerWidth &&
              document.querySelector('.feedback').scrollWidth <=
                document.querySelector('.feedback').clientWidth,
          ),
        )
        await p.keyboard.press('Escape')
        assert(await p.isHidden('.feedback'))
      }
    }
    await p.goto(host + '?review=1#pricing')
    await p.fill('#name', 'This order must stay private')
    await p.fill('#quantity', '8')
    await p.click('footer .feedbackLink')
    await p.click('.feedback input[value=bug]')
    await p.fill('.feedback textarea', '  ')
    await p.click('.feedback [type=submit]')
    assert.equal(posts.length, 0)
    await p.fill('.feedback textarea', 'Test issue only')
    await p.fill('.feedback input[type=email]', 'not-an-email')
    await p.click('.feedback [type=submit]')
    assert.equal(posts.length, 0)
    await p.fill('.feedback input[type=email]', 'test@example.com')
    await p.click('.feedback [type=submit]')
    await p.waitForSelector('.feedback [role=alert]')
    assert.equal(await p.inputValue('.feedback textarea'), 'Test issue only')
    await p.click('.feedback [type=submit]')
    await p.waitForSelector('text=Too many messages')
    await p.click('.feedback [type=submit]')
    await p.waitForSelector('text=Feedback received')
    assert.equal(posts.length, 3)
    assert.deepEqual(posts[0][0], posts[2][0])
    assert.deepEqual(posts[0][0], {
      id: posts[0][0].id,
      tool: 'pricing',
      kind: 'bug',
      message: 'Test issue only',
      email: 'test@example.com',
    })
    assert(!posts[0][1].referer?.includes('review'))
    assert.equal(posts[0][1].origin, host.slice(0, -1))
    await p.click('.feedbackThanks button')
    assert.equal(await p.inputValue('#quantity'), '8')
    await p.click('footer .feedbackLink')
    assert.equal(await p.inputValue('.feedback textarea'), '')
    assert.equal(await p.inputValue('.feedback input[type=email]'), '')
    await p.goto(host + 'tools/leftover-filament.html#left=1&keep=1')
    assert.match(await p.innerText('#matches'), /No sample/)
    const suggest = p.getByRole('button', { name: 'Suggest a model' })
    await suggest.focus()
    await p.keyboard.press('Enter')
    assert(await p.isChecked('.feedback input[value=model]'))
    assert.equal(await p.inputValue('.feedback select'), 'leftover-filament')
    assert.match(await p.innerText('.messageLabel'), /finder/)
    await p.click('.feedback input[value=bug]')
    await p.keyboard.press('Escape')
    await suggest.click()
    assert(await p.isChecked('.feedback input[value=model]'))
    await p.fill('.feedback textarea', 'A cable clip under 3 g')
    await p.click('.feedback [type=submit]')
    await p.waitForSelector('text=Feedback received')
    assert.deepEqual(posts.at(-1)[0], {
      id: posts.at(-1)[0].id,
      tool: 'leftover-filament',
      kind: 'model',
      message: 'A cable clip under 3 g',
      email: '',
    })
    await p.click('.feedbackThanks button')
    assert.equal(await p.inputValue('#left'), '1')
    await p.click('footer .feedbackLink')
    assert(await p.isChecked('.feedback input[value=suggestion]'))
    const modelUrl = p.locator('.feedback input[name=modelUrl]')
    assert(await modelUrl.isHidden())
    await p.click('.feedback input[value=model]')
    assert.equal(await modelUrl.inputValue(), '')
    for (const invalid of [
      'not a link',
      'ftp://models.example/clip',
      'https://models.example/clip.STL?x=1',
    ]) {
      await modelUrl.fill(invalid)
      await p.click('.feedback [type=submit]')
      assert.equal(posts.length, 4)
      assert(await modelUrl.evaluate((el) => !el.validity.valid))
    }
    const url = 'https://studio.example.org/models/clip?variant=3&size=s#notes'
    await modelUrl.fill(url)
    await p.click('.feedback [type=submit]')
    await p.waitForSelector('text=Feedback received')
    assert.equal(posts.at(-1)[0].modelUrl, url)
    assert.equal(posts.at(-1)[0].message, '')
    await p.click('.feedbackThanks button')
    await suggest.click()
    assert.equal(await modelUrl.inputValue(), '')
    await modelUrl.fill('http://other.example.com/holder')
    await p.fill('.feedback textarea', 'Holder')
    await p.click('.feedback input[value=bug]')
    assert(await modelUrl.isHidden())
    assert(await modelUrl.isDisabled())
    await p.click('.feedback [type=submit]')
    await p.waitForSelector('text=Feedback received')
    assert.equal(posts.at(-1)[0].kind, 'bug')
    assert(!('modelUrl' in posts.at(-1)[0]))
    assert.deepEqual(errors, [])
    console.log(
      '12 pages at 3 widths. Both triggers, keyboard, validation, retry, rate limit, privacy, success and calculator state passed.',
    )
  } finally {
    await b.close()
  }
})()
