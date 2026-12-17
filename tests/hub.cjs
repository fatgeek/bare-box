// SPDX-License-Identifier: MPL-2.0
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const { pathToFileURL } = require('node:url')
const root = process.argv[2] || pathToFileURL(process.cwd() + '/web/').href
const live = root.startsWith('https://')
function archive(files) {
  return execFileSync(
    'python3',
    [
      '-c',
      `
import sys, io, zipfile, json
buf=io.BytesIO()
with zipfile.ZipFile(buf,'w',zipfile.ZIP_DEFLATED) as z:
    for name, body in json.load(sys.stdin).items():
        z.writestr(name,body)
sys.stdout.buffer.write(buf.getvalue())`,
    ],
    { input: JSON.stringify(files) },
  )
}
const base = '3D/3dmodel.model'
const mesh =
  '<mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="1" y="0" z="0"/><vertex x="0" y="2" z="0"/></vertices><triangles><triangle v1="0" v2="1" v3="2"/></triangles></mesh>'
const model = (objects, build) =>
  '<model unit="inch" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06"><resources>' +
  objects +
  '</resources><build>' +
  build +
  '</build></model>'
const file = (buffer) => ({ name: 'test.3mf', mimeType: 'application/octet-stream', buffer })
;(async () => {
  const browser = await chromium.launch({ args: ['--disable-gpu'] })
  try {
    const p = await browser.newPage()
    p.setDefaultTimeout(6000)
    const errors = [],
      network = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('request', (r) => {
      if (r.method() !== 'GET') network.push(r.method())
    })
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    await p.addInitScript(() => Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' }))
    async function page(slug) {
      await p.goto(root + slug + (live ? '' : '.html'))
      for (const width of [320, 390, 768, 1024, 1440]) {
        await p.setViewportSize({ width, height: 850 })
        await p.evaluate(() => document.fonts.ready)
        assert.ok(
          await p.evaluate(() => document.body.scrollWidth <= innerWidth),
          slug + ' ' + width,
        )
      }
    }
    async function download(id) {
      const event = p.waitForEvent('download')
      await p.click(id)
      return fs.readFileSync(await (await event).path())
    }
    await p.goto(root + (live ? '' : 'index.html') + '#spool-check')
    await p.fill('#tare', '450')
    await p.locator('a[href*="leftover-filament#"],a[href*="leftover-filament.html#"]').click()
    await p.waitForSelector('#available')
    assert.equal(await p.inputValue('#left'), '35')
    assert.equal(await p.inputValue('#keep'), '15')
    await page('tools/leftover-filament')
    await p.fill('#left', '50')
    assert.equal(await p.locator('.card a[download]').count(), 11)
    assert.ok(
      await p.evaluate(async () => {
        await Promise.all([...document.images].map((i) => i.decode()))
        return true
      }),
    )
    const stl = await download('.card a[download] >> nth=0')
    assert.equal(stl.length, 84 + 50 * stl.readUInt32LE(80))
    const example = 'https://designs.example.org/clip?version=2#details'
    await p.evaluate((url) => {
      const model = { name: 'External clip', detail: 'Example', pla: 4, petg: 5, modelUrl: url }
      externalModels.push(model, { ...model, modelUrl: 'https://example.org/file.stl' })
      refresh()
    }, example)
    const clip = p.locator('.card').filter({ hasText: 'External clip' })
    assert.equal(await clip.count(), 1)
    assert.equal(await clip.locator('a').getAttribute('href'), example)
    assert.equal(await clip.locator('a').getAttribute('rel'), 'noopener noreferrer')
    assert.match(await clip.innerText(), /View model/)
    assert.doesNotMatch(await clip.innerText(), /Download STL/)
    assert.equal(await clip.locator('[download], img').count(), 0)
    await p.evaluate(() => externalModels.splice(-2))
    await p.fill('#left', '3.25')
    assert.equal(await p.locator('.card a[download]').count(), 1)
    await p.selectOption('#material', 'petg')
    assert.equal(await p.locator('.card a[download]').count(), 0)
    await p.setInputFiles('#files', {
      name: 'local.gcode',
      mimeType: 'text/plain',
      buffer: Buffer.from('; filament used [g] = 0.26\n'),
    })
    await p.waitForSelector('text=Short by 0.01 g')
    await p.fill('#left', '3.26')
    assert.match(await p.textContent('#uploads'), /Fits with 0.00/)
    await page('reference/heat-set-inserts')
    assert.match(await p.textContent('#bore'), /4.0 × 6.7/)
    await p.selectOption('#part', '4')
    assert.match(await p.textContent('#bore'), /4.4 × 5.0/)
    await p.selectOption('#part', {label:'CNC Kitchen #4-40 UNC × 5.7'})
    assert.match(await p.textContent('#bore'), /4.0 × 6.7/)
    assert.equal(await p.locator('#inchChart tbody tr').count(), 14)
    await p.selectOption('#part', 'custom')
    await p.fill('#hole', '0')
    assert.ok(await p.isDisabled('#coupon'))
    await p.fill('#hole', '5.1')
    const strip = await download('#coupon')
    assert.ok(strip.length > 500000)
    await page('materials/pla-vs-petg')
    await p.selectOption('#use', { index: 2 })
    assert.equal(await p.textContent('#pick'), 'PETG')
    await p.selectOption('#bed', { index: 1 })
    assert.match(await p.textContent('#pick'), /limits/)
    await page('troubleshooting/stringing')
    await p.selectOption('#symptom', { index: 3 })
    assert.match(await p.textContent('#first'), /Restore/)
    await page('tools/3mf-to-stl')
    const entry =
      '<object id="1"><components><component p:path="/3D/Objects/a.model" objectid="2" transform="-1 0 0 0 1 0 0 0 1 0 0 0"/></components></object>'
    const build = '<item objectid="1"/><item objectid="1" transform="1 0 0 0 1 0 0 0 1 5 0 0"/>'
    await p.setInputFiles(
      '#file',
      file(
        archive({
          [base]: model(entry, build),
          '3D/Objects/a.model': model('<object id="2">' + mesh + '</object>', ''),
        }),
      ),
    )
    await p.waitForSelector('#export:enabled')
    assert.match(await p.textContent('#geometry'), /152.4 × 50.8/)
    const both = await download('#export')
    assert.equal(both.readUInt32LE(80), 2)
    assert.equal(both.readFloatLE(92), 1)
    await p.selectOption('#objects', { index: 2 })
    assert.equal((await download('#export')).length, 134)
    for (const bad of [
      Buffer.from('bad archive'),
      archive({
        [base]: model(
          '<object id="1"><components><component objectid="1"/></components></object>',
          build,
        ),
      }),
      archive({ [base]: model('', build) }),
    ]) {
      await p.setInputFiles('#file', file(bad))
      await p.waitForFunction(
        () => document.getElementById('status').textContent !== 'Reading project…',
      )
      assert.ok(await p.isDisabled('#export'))
    }
    assert.deepEqual(errors, [])
    assert.deepEqual(network, [])
    console.log(
      'All five hub pages, local processing, transformations, STL downloads and bad files passed.',
    )
  } finally {
    await browser.close()
  }
})()
