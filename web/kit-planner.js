// SPDX-License-Identifier: MPL-2.0
'use strict'
;(() => {
  const { register, field, count, num, fail, safe, fmt, headline, lines } = tools
  let serial = 0
  const duration = (m) => Math.floor(m / 60) + ' hr ' + (m % 60) + ' min'
  function component(name, needed, stock, capacity, grams, minutes, rate) {
    const n = ++serial,
      id = 'part' + n
    const div = document.createElement('div')
    div.className = 'component'
    div.dataset.code = id
    div.innerHTML = `<div class="row"><h3>Part ${n}</h3><button class="quiet">Remove</button></div>
      <div class="fields">
      ${field(id + 'Name', 'Name', name, '', 'text')}
      ${field(id + 'Need', 'Per kit', needed, '', 'numeric')}
      ${field(id + 'Stock', 'In stock', stock, '', 'numeric')}
      ${field(id + 'Capacity', 'Parts per plate', capacity, '', 'numeric')}</div>
      <details><summary>Weight, time and cost per part</summary><div class="fields">
      ${field(id + 'Mass', 'Filament used', grams, 'g')}
      ${field(id + 'Time', 'Print time', minutes, 'min', 'numeric')}
      ${field(id + 'Rate', 'Filament price', rate, '/kg')}
      </div></details>`
    tools.labelRow(div)
    $('kitParts').append(div)
    $(id + 'Name').maxLength = 60
    return div
  }
  function plan(el) {
    const qty = count('targetKits')
    let weight = 0,
      totalCost = 0,
      run = 0,
      plates = 0,
      short = 0,
      extraMinutes = 0,
      extraMass = 0
    const parts = [...el.querySelectorAll('.component')].map((part) => {
      const id = part.dataset.code,
        name = $(id + 'Name').value.trim()
      if (!name) fail(id + 'Name', 'Give each part a name.')
      const need = count(id + 'Need'),
        stock = count(id + 'Stock', 0, 100000000),
        cap = count(id + 'Capacity')
      const mass = Math.round(num(id + 'Mass') * 100),
        mins = count(id + 'Time', 0, 600000),
        rate = Math.round(num(id + 'Rate', 0, 10000) * 100)
      const required = qty * need,
        missing = Math.max(0, required - stock),
        loads = Math.ceil(missing / cap)
      plates += loads
      short += missing
      extraMinutes += missing * mins
      extraMass += missing * mass
      run += required * mins
      weight += required * mass
      totalCost += required * mass * rate
      return {
        name,
        required,
        missing,
        loads,
        stock,
        need,
        complete: Math.floor(stock / need),
        mass,
        mins,
      }
    })
    const ready = Math.min(...parts.map((p) => p.complete))
    return {
      qty,
      ready,
      parts,
      plates,
      short,
      extraMinutes,
      extraMass,
      job: {
        qty,
        grams: weight / 100,
        rate: weight ? totalCost / weight / 100 : 0,
        run,
        material: Math.round(totalCost / 100000),
        name: $('kitName').value.trim() || 'Kit',
        from: 'Kit Planner',
      },
    }
  }
  register({
    id: 'kit-planner',
    title: 'Kit Planner',
    subtitle: 'Count the complete kits on your shelf and work out which parts to print next.',
    help: '<p>Enter finished parts in stock, how many of each go into a kit, and how many fit on a plate. Each part uses separate plates. The last plate can be partially filled.</p><p>Enter time and grams per part, including its share of supports and purge. Multiply these averages by the missing pieces for the print queue, or by all pieces for the full order’s replacement cost. Pricing uses the full order so existing stock still has value.</p>',
    inputs: `<section><h2 class="heading">Order</h2><div class="fields">${field('kitName', 'Kit name', 'Box set', '', 'text')}${field('targetKits', 'Kits ordered', 12, '', 'numeric')}</div></section>
      <section><div id="kitParts"></div><div class="inline"><button class="compact" id="addPart">+ Add part</button></div></section>`,
    setup(el, refresh) {
      $('kitName').maxLength = 80
      function sync() {
        const buttons = el.querySelectorAll('.component button')
        buttons.forEach((btn) => (btn.disabled = buttons.length === 1))
        $('addPart').disabled = buttons.length >= 30
      }
      function insert(...values) {
        const part = component(...values)
        part.querySelector('button').onclick = () => {
          part.remove()
          sync()
          refresh()
        }
        sync()
      }
      insert('Base', 1, 12, 2, 60, 120, 22)
      insert('Lid', 1, 10, 4, 35, 75, 22)
      insert('Foot', 4, 36, 16, 3, 5, 22)
      $('addPart').onclick = () => {
        insert('Part ' + (serial + 1), 1, 0, 1, 0, 0, 22)
        refresh()
        $('part' + serial + 'Name').select()
      }
      const actions = el.querySelector('.extras')
      actions.innerHTML =
        '<button class="primary" id="priceKits">Price full order</button><p class="note" id="kitHint"></p>'
      $('priceKits').onclick = () => importJob(plan(el).job)
    },
    calculate(el) {
      const { qty, parts, ready, short, plates, extraMinutes, extraMass, job } = plan(el)
      const complete = parts.every((p) => p.mass > 0 && p.mins > 0)
      const fits = job.grams <= 100000 && job.run <= 600059
      $('priceKits').disabled = !complete || !fits
      $('kitHint').textContent = !complete
        ? 'Enter a weight and print time for every part to price the order.'
        : !fits
          ? 'Split the order into smaller jobs to use Pricing.'
          : 'Pricing includes replacement cost for parts already on hand. Check each part’s example weight, time and price first.'
      const rows = parts
        .map(
          (
            p,
          ) => `<div class="run"><strong>${safe(p.name)} · ${p.stock} of ${p.required} on hand</strong>
        <span class="${p.missing ? 'negative' : 'positive'}">${p.missing ? 'Print ' + fmt(p.missing) + ' on ' + fmt(p.loads) + ' plate' + (p.loads === 1 ? '' : 's') : 'Covered · ' + fmt(p.stock - p.required) + ' left over'}</span></div>`,
        )
        .join('')
      return (
        headline('Complete kits in stock', fmt(ready), ready >= qty ? 'positive' : '') +
        `<p>${ready >= qty ? 'You have enough parts for this order.' : fmt(qty - ready) + ' more kits to assemble after printing.'}</p><h2>Parts to print</h2>` +
        rows +
        lines([
          ['Missing pieces', fmt(short)],
          ['Additional plates', fmt(plates)],
          ...(complete
            ? [
                ['Filament to print', fmt(extraMass / 100) + ' g'],
                ['Printer time remaining', duration(extraMinutes)],
              ]
            : []),
        ]) +
        '<p class="note">One part type per plate. Time and weight use per-part averages.</p>' +
        (complete
          ? '<h2>Full order</h2>' +
            lines([
              ['Filament', fmt(job.grams) + ' g'],
              ['Print time', duration(job.run)],
              ['Material value', money(job.material)],
            ])
          : '')
      )
    },
  })
})()
