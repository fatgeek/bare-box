// SPDX-License-Identifier: MPL-2.0
'use strict'
;(() => {
  const { register, field, num, count, fail, headline, fmt, lines } = tools
  const row = (id, label, a, b) =>
    `<div class="axis">${label}</div>${field(id + 'A', label + ' A', a)}${field(id + 'B', label + ' B', b)}`
  const headings = '<span></span><h3>Plate A</h3><h3>Plate B</h3>'
  let serial = 0
  function add(el, values) {
    const n = ++serial,
      code = 'color' + n
    const item = document.createElement('div')
    item.className = 'colorRow'
    item.dataset.code = code
    const [rate, a, b, s, t, p, q, u, v] = values
    item.innerHTML = `<div class="row"><h3>Filament ${n}</h3><button class="quiet">Remove</button></div>
      ${field(code + 'Rate', 'Price per kg', rate)}
      <div class="matrix">${headings}${row(code + 'model', 'Model (g)', a, b)}${row(code + 'supports', 'Supports (g)', s, t)}
      ${row(code + 'purge', 'Purge (g)', p, q)}${row(code + 'tower', 'Tower (g)', u, v)}</div>`
    tools.labelRow(item)
    el.querySelector('#colorRows').append(item)
    return item
  }
  function plate(letter, el) {
    const qty = count('copies' + letter),
      run = count('duration' + letter, 1, 600059)
    let weight = 0,
      raw = 0,
      waste = 0,
      wasteG = 0,
      model = 0
    for (const row of el.querySelectorAll('.colorRow')) {
      const id = row.dataset.code
      const rate = Math.round(num(id + 'Rate', 0, 10000) * 100)
      for (const type of ['model', 'supports', 'purge', 'tower']) {
        const g = Math.round(num(id + type + letter) * 100)
        weight += g
        raw += rate * g
        if (type === 'model') model += g
        if (type === 'tower' || type === 'purge') {
          waste += rate * g
          wasteG += g
        }
      }
    }
    if (!model) throw new RangeError('Enter model grams for plate ' + letter + '.')
    if (weight > 10000000) throw new RangeError('Keep each plate below 100 kg.')
    const grams = weight / 100,
      material = Math.round(raw / 100000),
      rate = raw / weight / 100
    const machine =
      Math.round((run * data.watts * data.kwh) / 600) + Math.round((run * data.wear * 100) / 60)
    return {
      qty,
      run,
      material,
      rate,
      grams,
      waste: waste / 100000,
      wasteG: wasteG / 100,
      machine,
      unit: (material + machine) / qty,
    }
  }
  register({
    id: 'purge-cost',
    title: 'Purge Cost',
    subtitle:
      'Compare two multicolor slices of the same part. See how much each copy spends on color changes.',
    help: '<p>Use grams for the entire plate, split by filament. Include each gram exactly once. If the slicer combines tower and purge, enter that total under purge and put zero under tower.</p><p>Waste includes purge and tower. The comparison adds all material, electricity and machine wear. Pricing applies labor, fees and your failure allowance after import. Prices use the currency in the header.</p>',
    inputs: `<section><h2>Plate totals</h2><div class="matrix">${headings}${row('copies', 'Copies', 1, 4)}${row('duration', 'Minutes', 95, 325)}</div>
      <p class="note">Use whole plate totals from your slicer. Count purge and tower grams only once.</p></section>
      <section><div id="colorRows"></div><div class="inline"><button id="addColor" class="compact">+ Add filament</button></div></section>`,
    setup(el, refresh) {
      function insert(values) {
        const item = add(el, values)
        item.querySelector('button').onclick = () => {
          item.remove()
          update()
          refresh()
        }
        update()
      }
      function update() {
        const buttons = el.querySelectorAll('.colorRow button')
        for (const b of buttons) b.disabled = buttons.length === 1
        $('addColor').disabled = buttons.length >= 16
      }
      insert([22, 30, 120, 1, 4, 12, 14, 3, 3])
      insert([26, 10, 40, 0, 0, 8, 10, 2, 2])
      $('addColor').onclick = () => {
        insert([22, 0, 0, 0, 0, 0, 0, 0, 0])
        refresh()
        $('color' + serial + 'Rate').focus()
      }
      const actions = el.querySelector('.extras')
      actions.innerHTML =
        '<div class="compare"><button class="primary" id="priceA">Price plate A</button><button class="primary" id="priceB">Price plate B</button></div><p class="note">Copy the selected plate to Pricing as one batch. You can undo the import there.</p>'
      for (const letter of ['A', 'B'])
        $('price' + letter).onclick = () => {
          importJob({ ...plate(letter, el), name: 'Multicolor print', from: 'Plate ' + letter })
        }
    },
    calculate(el) {
      for (const key of ['watts', 'kwh', 'wear'])
        if (pricing.validate(key, read(key)))
          throw new RangeError('Check machine rates in Pricing.')
      const a = plate('A', el),
        b = plate('B', el)
      const diff = Math.round(a.unit) - Math.round(b.unit)
      const pair = (fn) => fn(a) + ' / ' + fn(b)
      const unit = (p) => money(Math.round(p.unit))
      const ratio = Math.max(a.unit, b.unit, 1)
      const bars = [a, b]
        .map((p, i) => {
          const y = 20 + i * 43,
            scale = 218 / ratio / p.qty
          const width = (p.material + p.machine) * scale,
            waste = Math.min(width, p.waste * scale)
          return `<text x="15" y="${y + 14}">${i ? 'B' : 'A'}</text><rect x="38" y="${y}" width="${width - waste}" height="17" fill="#768797"/><rect x="${38 + width - waste}" y="${y}" width="${waste}" height="17" fill="var(--accent)"/><text class="small" x="337" text-anchor="end" y="${y + 14}">${unit(p)}</text>`
        })
        .join('')
      return (
        headline(
          diff ? 'Plate ' + (diff > 0 ? 'B' : 'A') + ' saves per copy' : 'Same cost per copy',
          diff ? money(Math.abs(diff)) : unit(a),
          'positive',
        ) +
        `<svg class="viz" viewBox="0 0 350 100" aria-hidden="true">${bars}</svg><p class="note">Blue shows purge and tower cost per copy.</p>` +
        lines([
          ['Per copy', 'Plate A / Plate B'],
          ['Running cost', pair(unit)],
          ['Purge + tower', pair((p) => money(Math.round(p.waste / p.qty)))],
          ['Waste weight', pair((p) => fmt(p.wasteG / p.qty) + ' g')],
          ['Print time', pair((p) => fmt(p.run / p.qty) + ' min')],
        ]) +
        lines([
          ['Full plate', 'Plate A / Plate B'],
          ['Total filament', pair((p) => fmt(p.grams) + ' g')],
          ['Material cost', pair((p) => money(p.material))],
          ['Power + wear', pair((p) => money(p.machine))],
        ]) +
        `<p class="note">Uses the power and wear rates in <a href="#pricing">Pricing</a>. Labor, failures and fees are excluded from this comparison.</p>`
      )
    },
  })
})()
