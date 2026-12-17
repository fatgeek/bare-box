// SPDX-License-Identifier: MPL-2.0
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { parse, seconds } = require('../web/slicer.js')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const root = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'slicer-'))
process.on('exit', () => fs.rmSync(root, { recursive: true, force: true }))
execFileSync('python3', [path.join(__dirname, 'slice-fixtures.py'), root])
const url = process.argv[2] || 'file://' + process.cwd() + '/web/index.html'
const sample = (name, data) => ({
  name,
  mimeType: 'application/octet-stream',
  buffer: Buffer.from(data),
})
const orca =
  '; model printing time: 1h 3m 2s; total estimated time: 1h 8m 4s\n; filament used [g] = 2.7, 10.6\n; total filament used for wipe tower [g] = 3\n'
assert.equal(seconds('1d 2h 4m 59s'), 93899)
assert.equal(seconds('01:02:03'), 3723)
assert.equal(parse(orca).time, 4084)
assert.equal(parse(orca).grams, 13.3)
assert.equal(parse(orca + '; total filament used [g] = 15.00').grams, 15)
assert.equal(parse(';TIME:2567\n;Filament used: 2.15m, 0.01m').length, 2160)
assert.equal(parse(';PRINT.TIME:1000\n;EXTRUDER_TRAIN.0.MATERIAL.VOLUME_USED:2265').volume, 2.265)
assert.equal(parse(';estimated first layer printing time (normal mode) = 2m').time, 0)
assert.equal(parse('M117 TIME:148').time, 0)
assert.equal(parse('; total filament weight [g] : 14.87').grams, 14.87)
;(async () => {
  const browser = await chromium.launch()
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 960 } })
    p.setDefaultTimeout(3500)
    const errors = [],
      requests = []
    p.on('pageerror', (e) => errors.push(e.message))
    await p.goto(url + '#pricing')
    await p.evaluate(() => document.fonts.ready)
    p.on('request', (r) => requests.push(r.url()))
    const set = async (file) => {
      await p.setInputFiles('#sliceFile', file)
      await p.waitForFunction(
        () => !document.getElementById('sliceStatus').textContent.includes('Reading'),
      )
    }
    const input = (id) => p.inputValue('#' + id)
    const click = (id) => p.click('#' + id)
    const fill = (id, val) => p.fill('#' + id, String(val))
    const text = (id) => p.textContent('#' + id)
    const match = async (g, h, m) =>
      assert.deepEqual(
        await Promise.all(['grams', 'hours', 'minutes'].map(input)),
        [g, h, m].map(String),
      )

    await fill('quantity', 5)
    await fill('kg', 24)
    await fill('offer', 12)
    const [chooser] = await Promise.all([p.waitForEvent('filechooser'), click('sliceDrop')])
    await chooser.setFiles(root + '/gauge.gcode')
    await p.waitForSelector('#transfer')
    await match(6.88, 0, 33)
    assert.equal(await input('kg'), '24')
    assert.equal(await input('quantity'), '1')
    assert.equal(await input('name'), 'gauge')
    assert.equal(await input('offer'), '')
    assert.match(await text('importNote'), /32m 43s/)
    assert.equal(await p.getAttribute('#batch', 'aria-pressed'), 'true')
    await fill('quantity', 10)
    assert.equal(await text('material'), '$0.17')
    await click('undoImport')
    await match(125, 5, 30)
    assert.equal(await input('quantity'), '5')
    assert.equal(await input('offer'), '12')
    await set(root + '/gauge.bgcode')
    await match(6.88, 0, 33)
    await click('undoImport')
    await p.evaluate((data) => {
      const transfer = new DataTransfer()
      transfer.items.add(new File([data], 'My_box.GCODE'))
      const box = document.querySelector('#sliceDrop')
      for (const type of ['dragover', 'drop'])
        box.dispatchEvent(
          new DragEvent(type, { dataTransfer: transfer, bubbles: true, cancelable: true }),
        )
    }, orca)
    await p.waitForSelector('#transfer')
    await match(13.3, 1, 9)
    assert.equal(await input('name'), 'My box')

    await set(
      sample(
        'new.gcode',
        '; total estimated time: 40m\n; total filament weight [g] : 32.45\n' +
          'G1 X2\n'.repeat(400000),
      ),
    )
    await match(32.45, 0, 40)
    await set(sample('a.gcode', ';TIME:3650\n;Filament used: 2m\n'))
    await p.waitForSelector('#sliceForm')
    assert.equal(await input('sliceMass'), '5.97')
    await fill('sliceDensity', '1.00')
    assert.equal(await input('sliceMass'), '4.81')
    await p.click('#sliceForm .primary')
    await match(4.81, 1, 1)
    await set(root + '/check.gcode')
    await p.waitForSelector('#sliceMass')
    assert.equal(await input('sliceMass'), '5.8')
    await click('close')
    await match(4.81, 1, 1)
    for (const bad of [
      sample('solid.stl', 'solid'),
      sample('bad.gcode', 'G1 F30'),
      sample('x.3mf', 'bad'),
      sample('0.gcode', ''),
      sample('part.gcode', ';TIME:123\n;filament used [g] = 100001'),
    ]) {
      await set(bad)
      assert((await text('sliceStatus')).length > 0)
      await match(4.81, 1, 1)
    }
    await p.setViewportSize({ width: 390, height: 844 })
    await set(sample('half.gcode', ';TIME:900'))
    await p.waitForSelector('#sliceMass')
    assert.equal(await input('sliceMass'), '')

    await fill('sliceMass', 10)
    await p.click('#sliceForm .primary')
    await match(10, 0, 15)
    await set(root + '/plates.gcode.3mf')
    await p.waitForSelector('#platePick')
    assert.equal(await input('sliceMass'), '37.27')
    assert.equal(await input('sliceH'), '2')

    await p.selectOption('#platePick', '2')
    await p.click('#sliceForm .primary')
    await match(7.27, 0, 50)
    await set(root + '/plates.gcode.3mf')
    await p.click('#sliceForm .primary')
    await match(37.27, 2, 0)
    await set(root + '/embedded.3mf')
    await match(6.88, 0, 33)
    await set(root + '/unsliced.3mf')
    assert.match(await text('sliceStatus'), /no slice estimates/)
    await match(6.88, 0, 33)
    await click('reset')
    await click('confirm')
    await match(125, 5, 30)
    assert.equal(await p.getAttribute('#single', 'aria-pressed'), 'true')
    assert.deepEqual(requests, [])
    assert.deepEqual(errors, [])
    console.log(
      'Chooser, drop, Prusa text/binary, Orca, Bambu, Cura, partial, undo, 3MF, reset and no network passed.',
    )
  } finally {
    await browser.close()
  }
})()
