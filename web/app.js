// SPDX-License-Identifier: MPL-2.0
'use strict'
// Detached panels retain in-tab inputs for handoffs without adding unrelated
// text or controls to the active page. Nothing is serialized to storage.
const parked = document.createDocumentFragment()
const $ = (id) => document.getElementById(id) || parked.getElementById(id)
const all = (selector) => [...document.querySelectorAll(selector), ...parked.querySelectorAll(selector)]
// Only static labels and icons belong in these templates. Use textContent for user data.
const paths = {
  copy: 'M10 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H10a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1ZM15 5V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h1',
  printer: 'M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h.5',
  reset: 'M3 4v6h6M3.5 10A9 9 0 1 1 5 18',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4 2.83q-1 .4-1 2M12 17h.01',
  x: 'M6 6l12 12M18 6 6 18',
  down: 'M6 9l6 6 6-6',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
}
const fields = {
  grams: ['Filament used', '125', 'g'],
  kg: ['Filament price', '22.00', '/kg'],
  margin: ['Target profit margin', '30', '%'],
  watts: ['Average power', '150', 'W'],
  kwh: ['Electricity rate', '0.16', '/kWh'],
  wear: ['Machine wear', '0.50', '/hr'],
  failure: ['Failure rate', '10', '%'],
  work: ['Hands-on time', '15', 'min'],
  wage: ['Hourly rate', '20.00', '/hr'],
  extras: ['Packaging, shipping & other costs', '1.00', '$'],
  fee: ['Marketplace fee', '9.5', '%'],
  fixed: ['Fixed fee', '0.25', '$'],
  tax: ['Buyer’s sales tax (eBay only)', '0', '%'],
  offer: ['Buyer’s price for the full order', '', '$'],
}
for (const el of all('[data-field]')) {
  const key = el.dataset.field
  const [label, value, unit] = fields[key]
  const money = unit.startsWith('/') || unit === '$'
  el.classList.add('field')
  const basis = key === 'grams' ? '<span class="basis"></span>' : ''
  const prefix = money ? '<span class="symbol"></span>' : ''
  const suffix = unit === '$' ? '' : `<span>${unit}</span>`
  const placeholder = key === 'offer' ? 'placeholder="Enter amount"' : ''
  el.innerHTML = `
    <label id="${key}-label" for="${key}">${label}${basis}</label>
    <div class="control">
      ${prefix}
      <input id="${key}" value="${value}" inputmode="decimal" autocomplete="off" ${placeholder}>
      ${suffix}
    </div>
    <small></small>`
}
for (const el of all('[data-icon]'))
  el.insertAdjacentHTML(
    'afterbegin',
    '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[el.dataset.icon] + '"/></svg>',
  )

const costLabels = {
  material: 'Filament',
  power: 'Electricity',
  machine: 'Machine wear',
  retries: 'Failed prints',
  labor: 'Labor',
  packing: 'Packaging & extras',
  selling: 'Marketplace fees',
}
const costRows = Object.entries(costLabels).map(([key, label]) => {
  const row = document.createElement('div')
  row.innerHTML = `<dt>${label}<span aria-hidden="true"></span></dt><dd id="${key}"></dd>`
  $('lines').append(row)
  return { key, amount: row.querySelector('dd'), meter: row.querySelector('span') }
})

// Rates are optional preferences. Never persist a job or a calculated quote.
const rateKeys = [
  'currency',
  'kg',
  'watts',
  'kwh',
  'wear',
  'failure',
  'fee',
  'fixed',
  'tax',
  'margin',
  'wage',
]
const storageKey = 'barebox.print.rates.v1'
const keys = Object.keys(pricing.rules).filter((k) => k !== 'offer')
const read = (key) => $(key).value.trim().replace(',', '.')
let imported = null
let batch = false,
  data,
  result,
  money
const dialogs = document.querySelector('dialog[aria-labelledby=dialogTitle]')
function modal(title, html) {
  $('dialogTitle').textContent = title
  $('content').innerHTML = html
  dialogs.showModal()
}
$('close').onclick = () => dialogs.close()
function remember() {
  $('saved').textContent = ''
  try {
    if (!$('remember').checked) localStorage.removeItem(storageKey)
    else if (result) {
      localStorage.setItem(
        storageKey,
        JSON.stringify(
          Object.fromEntries(
            rateKeys.map((k) => [
              k,
              k === 'kg' && imported?.material != null ? imported.before.kg : read(k),
            ]),
          ),
        ),
      )
      $('saved').textContent = 'Rates saved. Job and offer details stay out of storage.'
    }
  } catch {
    if ($('remember').checked) $('saved').textContent = 'Storage unavailable in this browser.'
  }
}
try {
  const saved = JSON.parse(localStorage.getItem(storageKey))
  if (saved) {
    for (const k of rateKeys) if (typeof saved[k] === 'string') $(k).value = saved[k]
    $('remember').checked = true
  }
} catch {
  // Browsers may block storage or return malformed preferences. Keep the defaults.
}

function validate(k) {
  const field = $(k).closest('.field')
  const err = pricing.validate(k, read(k))
  $(k).setAttribute('aria-invalid', !!err)
  if (err) {
    const small = field.querySelector('small')
    small.id = k + '-error'
    small.textContent = (k === 'minutes' ? 'Minutes — ' : k === 'hours' ? 'Hours — ' : '') + err
    $(k).setAttribute('aria-describedby', small.id)
  } else $(k).removeAttribute('aria-describedby')
  return err
}
function offer() {
  const verdict = $('verdict')
  verdict.textContent = ''
  if (!read('offer')) {
    $('offer').setAttribute('aria-invalid', 'false')
    verdict.className = 'muted'
    if (result?.profit > 0)
      verdict.textContent =
        'You can take up to ' +
        money(result.total - result.floor) +
        ' off this quote before the order loses money.'
    return
  }
  if (validate('offer') || !result) return
  const check = pricing.calculate({ ...data, offer: read('offer') })
  const message =
    check.profit < 0
      ? money(-check.profit) + ' loss'
      : check.profit === 0
        ? 'Break-even'
        : money(check.profit) + ' profit'
  const margin = check.margin == null ? '' : ' · ' + Number(check.margin.toFixed(2)) + '% margin'
  verdict.className = check.meets ? 'positive' : check.profit < 0 ? 'negative' : ''
  verdict.textContent =
    message +
    margin +
    '. ' +
    (check.meets
      ? 'Meets your target.'
      : check.profit < 0
        ? check.floor > check.total
          ? 'Add ' + money(check.floor - check.total) + ' to break even.'
          : 'A lower fixed fee lets ' + money(check.floor) + ' break even.'
        : 'Your suggested quote is ' + money(result.suggested) + '.')
}

function render() {
  const currency = $('currency').value || 'USD'
  const fmt = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
  })
  money = (c) => fmt.format(c / 100)
  for (const node of all('.symbol'))
    node.textContent = fmt.formatToParts(0).find((p) => p.type === 'currency').value
  for (const [key, [, , unit]] of Object.entries(fields)) {
    const label = $(key + '-label').textContent.split(' · ')[0]
    const suffix = unit === '$' ? currency : unit.startsWith('/') ? currency + unit : unit
    $(key).setAttribute('aria-label', label + (batch && key === 'grams' ? ' · batch' : '') + ' (' + suffix + ')')
  }
  $('status').textContent = ''
  for (const el of all('#calculator .field small')) el.textContent = ''
  for (const el of all('.basis')) el.textContent = batch ? ' · batch' : ''
  $('batch').setAttribute('aria-pressed', batch)
  $('single').setAttribute('aria-pressed', !batch)
  $('less').disabled = +read('quantity') <= 1
  $('more').disabled = +read('quantity') >= 10000
  data = { batch, ...Object.fromEntries(keys.map((k) => [k, Number(read(k))])) }
  if (imported?.material != null) data.materialCents = imported.material
  updateExamples()
  // eBay's extra rules apply only while its preset rates are unchanged.
  if ($('feeExample').value === 'ebay') data.small = { limit: 10, fee: 0.3 }
  else data.tax = 0
  result = null
  let error = ''
  // Validate every field so all errors are visible on the same pass.
  if (keys.map(validate).some(Boolean)) error = 'Check the highlighted fields to get a quote.'
  else
    try {
      result = pricing.calculate(data)
    } catch (e) {
      error = e.message
    }
  $('error').hidden = !error
  $('error').textContent = error
  for (const key of ['copy', 'print', 'math']) $(key).disabled = !result
  const price = result ? money(result.total) : '—'
  $('total').textContent = $('mobilePrice').textContent = price
  $('quotePage').querySelector('.hero').classList.toggle('long', price.length > 8)
  $('unit').textContent = result
    ? result.quantity === 1
      ? 'For 1 item'
      : result.quantity + ' items × ' + money(result.unit)
    : 'Quote unavailable'
  $('actual').textContent = result?.margin == null ? '—' : Number(result.margin.toFixed(2)) + '%'
  const totalCost = result ? result.costs + result.selling : 0
  $('cost').textContent = result ? money(totalCost) : '—'
  for (const key of ['floor', 'profit']) $(key).textContent = result ? money(result[key]) : '—'
  for (const { key, amount, meter } of costRows) {
    amount.textContent = result ? money(result[key]) : '—'
    meter.style.setProperty('--share', totalCost ? result[key] / totalCost : 0)
  }
  offer()
}
window.addEventListener('beforeprint', () => {
  if (!result || !$('quotePage').isConnected || $('quotePage').hidden) return
  const paper = document.createElement('article')
  paper.id = 'paper'
  for (const line of customer().split('\n')) {
    const p = document.createElement('p')
    p.textContent = line
    paper.append(p)
  }
  document.body.append(paper)
})
window.addEventListener('afterprint', () => $('paper')?.remove())
function customer() {
  const text = $('name').value.trim() || '3D print'
  return [
    '3D printing quote',
    text,
    'Quantity  ' + result.quantity,
    'Unit price  ' + money(result.unit),
    'Order total  ' + money(result.total) + ' ' + $('currency').value,
    'Before any applicable taxes.',
  ].join('\n')
}
document.addEventListener('input', (e) => {
  if (!e.target.matches('#calculator input,#currency')) return
  if (['kg', 'grams'].includes(e.target.id)) clearImport()
  render()
  if (e.target === $('remember') || $('remember').checked) remember()
})
for (const [id, n] of [
  ['less', -1],
  ['more', 1],
])
  $(id).onclick = () => {
    $('quantity').value = Math.max(
      1,
      Math.min(10000, Math.trunc(Number(read('quantity')) || 0) + n),
    )
    render()
  }
for (const id of ['batch', 'single'])
  $(id).onclick = () => {
    if (id === 'single') clearImport()
    batch = id === 'batch'
    render()
  }

// An import can temporarily replace the filament rate and the batch size.
function clearImport() {
  imported = null
  $('transfer').hidden = true
  $('kg-label').textContent = 'Filament price'
}
function importJob(job) {
  const fields = ['name', 'quantity', 'grams', 'hours', 'minutes', 'kg', 'offer']
  const before = Object.fromEntries(fields.map((k) => [k, $(k).value]))
  const previous = imported,
    wasBatch = batch
  const priorNote = $('importNote').textContent
  const originalRate = previous?.material != null ? previous.before.kg : before.kg
  imported = { before: { ...before, kg: originalRate }, material: job.material }
  $('sliceStatus').textContent = ''
  batch = true
  $('name').value = job.name
  $('quantity').value = job.qty
  $('hours').value = Math.floor(job.run / 60)
  $('minutes').value = job.run % 60
  $('grams').value = job.grams
  $('offer').value = ''
  $('kg').value = job.material == null ? originalRate : job.rate.toFixed(2)
  $('kg-label').textContent =
    job.material == null ? 'Filament price' : 'Blended price (approx.)'
  $('transfer').hidden = false
  $('importNote').textContent =
    job.note ||
    job.from +
      ' · Exact batch material cost imported. Editing grams, price or switching to per item uses the displayed rate.'
  $('undoImport').onclick = () => {
    for (const k of fields) $(k).value = before[k]
    batch = wasBatch
    clearImport()
    if (previous) {
      imported = previous
      if (previous.material != null) $('kg-label').textContent = 'Blended price (approx.)'
      $('transfer').hidden = false
      $('importNote').textContent = priorNote
      $('undoImport').hidden = true
    }
    render()
  }
  $('undoImport').hidden = false
  if (!job.note) location.hash = 'pricing'
  render()
}
$('reset').onclick = () => {
  modal(
    'Restore the example?',
    '<p>This replaces the current job and clears any saved rates on this device.</p><button class="primary" id="confirm">Restore example</button>',
  )
  $('confirm').onclick = () => {
    for (const input of all('#calculator input')) input.value = input.defaultValue
    clearImport()
    $('sliceStatus').textContent = ''
    $('currency').value = 'USD'
    $('remember').checked = batch = false
    remember()
    dialogs.close()
    render()
  }
}
async function copyText(text) {
  if (navigator.clipboard) return navigator.clipboard.writeText(text)
  const tmp = document.createElement('textarea')
  tmp.value = text
  tmp.style.cssText = 'position:fixed;opacity:0;top:0;left:0;pointer-events:none'
  const focus = document.activeElement
  document.body.append(tmp)
  try {
    tmp.select()
    if (!document.execCommand('copy')) throw Error()
  } finally {
    tmp.remove()
    focus?.focus({preventScroll:true})
  }
}
$('copy').onclick = async () => {
  const text = customer()
  try {
    await copyText(text)
    $('status').textContent = 'Customer quote copied without costs or profit.'
  } catch {
    modal(
      'Copy customer quote',
      '<textarea id="manual" aria-label="Customer quote" readonly></textarea>',
    )
    $('manual').value = text
    $('manual').select()
  }
}
$('print').onclick = () => window.print()

$('help').onclick = () => modal('How it works', $('pricingHelp').innerHTML)

$('math').onclick = () => {
  const r = result,
    d = data
  const factor = batch ? 1 : r.quantity
  const equation = (name, calc, total) =>
    '<div class="equation"><b>' +
    name +
    '</b><span>' +
    calc +
    ' = ' +
    money(total) +
    '</span></div>'
  modal(
    'Quote math',
    equation(
      'Filament',
      d.materialCents != null
        ? 'Combined cost of imported materials'
        : d.grams + ' g × ' + factor + ' ÷ 1,000 × ' + d.kg,
      r.material,
    ) +
      equation(
        'Electricity',
        r.runtime + ' min ÷ 60 × ' + d.watts + ' W ÷ 1,000 × ' + d.kwh,
        r.power,
      ) +
      equation('Machine wear', r.runtime + ' min ÷ 60 × ' + d.wear, r.machine) +
      equation(
        'Failed prints',
        money(r.material + r.power + r.machine) +
          ' × ' +
          d.failure +
          ' ÷ ' +
          (100 - d.failure).toFixed(2),
        r.retries,
      ) +
      equation('Labor', d.work + ' min ÷ 60 × ' + d.wage, r.labor) +
      '<p>Extras add ' +
      money(r.packing) +
      '. Together these costs come to ' +
      money(r.costs) +
      '.</p>' +
      equation(
        'Quote for ' + r.quantity + ' item' + (r.quantity === 1 ? '' : 's'),
        money(r.costs + r.perOrder) +
          ' ÷ ' +
          ((100 - d.margin - d.fee * (1 + d.tax / 100)) / 100).toFixed(4) +
          ' (rounded up per item)',
        r.total,
      ) +
      equation(
        'Selling fees',
        money(r.feeTotal) + (d.tax ? ' with tax' : '') + ' × ' + d.fee + '% + ' + money(r.perOrder),
        r.selling,
      ) +
      equation(
        'Profit',
        money(r.total) + ' − ' + money(r.costs) + ' − ' + money(r.selling),
        r.profit,
      ) +
      '<p>We round each cost to cents, then round the unit price up to meet your margin after fees. Break-even is the lowest order total that covers costs with fees rounded to cents.</p>',
  )
}
const observer = new IntersectionObserver((entries) => {
  document.body.classList.toggle(
    'showPrice',
    !entries[0].isIntersecting && entries[0].boundingClientRect.top > 0,
  )
})
observer.observe($('result'))
// One-shot examples leave both fee fields editable and never change currency.
const feeExamples = { direct: ['0', '0.00'], etsy: ['9.5', '0.25'], ebay: ['13.6', '0.40'], stripe: ['2.9', '0.30'] }
function updateExamples() {
  const choice = Object.entries(feeExamples).find(([key, values]) =>
    (key === 'direct' || $('currency').value === 'USD') &&
    read('fee') && read('fixed') && +read('fee') === +values[0] && +read('fixed') === +values[1])
  $('feeExample').value = choice?.[0] || ''
  for (const option of $('feeExample').options)
    if (['etsy', 'ebay', 'stripe'].includes(option.value)) option.disabled = $('currency').value !== 'USD'
}
render()
$('feeExample').onchange = () => {
  const values = feeExamples[$('feeExample').value]
  if (!values) return
  $('fee').value = values[0]
  $('fixed').value = values[1]
  $('fee').dispatchEvent(new Event('input', { bubbles: true }))
}
$('feeInfo').onclick = () => modal('Fee examples', `
  <p>US rates checked December 16, 2026. Apply an example to replace both fee fields. Check your seller agreement and adjust them for your order.</p>
  <p><a href="https://www.etsy.com/legal/fees/" target="_blank" rel="noopener">Etsy</a> charges 6.5% per sale. US <a href="https://help.etsy.com/hc/en-us/articles/115015628847" target="_blank" rel="noopener">Etsy Payments</a> adds 3% plus $0.25 per order. The $0.20 listing or renewal fee is excluded. Add it to extras for each applicable listing. Etsy also charges fees on shipping. Include any shipping collected in the order total and put postage costs in extras.</p>
  <p><a href="https://www.ebay.com/help/selling/fees-credits-invoices/selling-fees?id=4364" target="_blank" rel="noopener">eBay</a> charges 13.6% in most categories without a Store, checked December 31, 2026. The fixed fee is $0.40, or $0.30 on orders of $10 or less. The preset applies the lower fee for you. eBay counts shipping and the buyer’s sales tax in the order total, so enter a typical tax rate to include it. Changing either fee turns off both eBay rules.</p>
  <p><a href="https://stripe.com/pricing" target="_blank" rel="noopener">Stripe</a> uses 2.9% plus $0.30 for a standard US online domestic card payment.</p>
  <p>Apart from eBay’s tax rate, these estimates use one sale total before tax. Actual fees can also apply to shipping and tax. Advertising, currency conversion and other surcharges are excluded.</p>`)
