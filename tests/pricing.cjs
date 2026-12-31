// SPDX-License-Identifier: MPL-2.0
const assert = require('node:assert/strict')
const { calculate, validate } = require('../web/cost.js')
const base = {
  quantity: 1,
  grams: 125,
  kg: 22,
  hours: 5,
  minutes: 30,
  margin: 30,
  watts: 150,
  kwh: 0.16,
  wear: 0.5,
  failure: 10,
  work: 15,
  wage: 20,
  extras: 1,
  fee: 9.5,
  fixed: 0.3,
}
const price = (overrides) => calculate({ ...base, ...overrides })
assert.deepEqual(price(), {
  material: 275,
  power: 13,
  machine: 275,
  retries: 63,
  labor: 500,
  packing: 100,
  costs: 1226,
  selling: 227,
  profit: 624,
  total: 2077,
  suggested: 2077,
  unit: 2077,
  floor: 1388,
  feeTotal: 2077,
  perOrder: 30,
  margin: (624 / 2077) * 100,
  meets: true,
  runtime: 330,
  quantity: 1,
})
assert.equal(price({ offer: 13.87 }).profit, -1)
assert.equal(price({ offer: 13.88 }).profit, 0)
assert.equal(price({ offer: 12 }).profit, -170)
assert.equal(price({ offer: 0 }).margin, null)
assert.equal(price({ quantity: 10, batch: true }).total, 2080)
assert.equal(price({ quantity: 10 }).labor, 500)
assert.equal(price({ failure: 50 }).retries, 563)
assert.equal(price({ failure: 0 }).retries, 0)
assert.equal(price({ watts: 1000, hours: 1, minutes: 0, kwh: 0.125 }).power, 13)
assert.equal(price({ grams: 1, kg: 1, quantity: 100 }).material, 10)
assert.equal(price({ fee: 0, fixed: 0, margin: 0 }).profit, 0)
assert.throws(() => price({ margin: 90.5 }))
assert.throws(() => price({ failure: 100 }))
for (const v of ['', 'NaN', 'Infinity', '0x10', '1e2', '-2', '.001'])
  assert.ok(validate('grams', v))
// eBay US: $0.30 instead of $0.40 up to $10, and fees on the total including sales tax.
const free = { grams: 0, hours: 0, minutes: 0, work: 0, failure: 0 }
const ebay = (o) => price({ ...free, fee: 13.6, fixed: 0.4, small: { limit: 10, fee: 0.3 }, ...o })
for (const [offer, tax, selling] of [
  [10, 0, 166],
  [10.01, 0, 176],
  [9.26, 8, 166], // $10.00 with tax
  [9.27, 8, 176], // $10.01 with tax
  [20, 8, 334],
  [50, 8, 774],
])
  assert.equal(ebay({ offer, tax }).selling, selling)
assert.equal(price({ tax: 100, fee: 0 }).selling, 30)
assert.equal(ebay({ extras: 5.3 }).total, 993)
assert.equal(ebay({ extras: 5.4 }).total, 1029)
assert.throws(() => ebay({ margin: 86, tax: 8 }), /less than 100%/)
for (let i = 1; i <= 2000; i++) {
  const input = {
    extras: i / 100,
    quantity: (i % 7) + 1,
    margin: (i * 13) % 60,
    tax: ((i * 37) % 12000) / 1000,
  }
  const r = ebay(input)
  assert.ok(r.meets)
  assert.equal(r.perOrder, r.feeTotal <= 1000 ? 30 : 40)
  assert.ok(ebay({ ...input, offer: r.floor / 100 }).profit >= 0)
  assert.ok(ebay({ ...input, offer: (r.floor - 1) / 100 }).profit < 0)
}
for (let i = 1; i <= 6000; i++) {
  const input = {
    quantity: (i % 101) + 1,
    grams: ((i * 117) % 50000) / 100,
    fee: (i % 2801) / 100,
    margin: ((i * 17) % 7000) / 100,
    failure: i % 55,
    batch: i % 3 === 0,
  }
  const r = price(input)
  assert.ok(r.meets)
  assert.equal(r.total, r.unit * r.quantity)
  assert.equal(r.total, r.profit + r.costs + r.selling)
  assert.ok(price({ ...input, offer: r.floor / 100 }).profit >= 0)
  assert.ok(price({ ...input, offer: (r.floor - 1) / 100 }).profit < 0)
}
console.log('Example, eBay fees, edge cases and 8,000 order checks passed.')
