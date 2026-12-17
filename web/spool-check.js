// SPDX-License-Identifier: MPL-2.0
'use strict'
;(() => {
  const { register, field, fail, num, count, fmt, headline, lines } = tools
  const storage = 'barebox.spools.v1'
  register({
    id: 'spool-check',
    title: 'Spool Check',
    subtitle: 'Weigh a partial spool to see whether you can finish your print.',
    help: '<p>Search for the manufacturer and select the matching spool to fill in an estimate. Each estimate uses two published figures within 3 g of each other. Individual spools can vary by more, so weigh a matching empty if the result is close. Choose Unknown manufacturer to enter your own weight.</p><p>Weigh the spool with the filament on it. Subtract the weight of an empty spool of the same kind and set aside a reserve for uncertainty. Include supports, priming and purge in your slicer estimate.</p><p>Use the total weight once for a whole batch. For repeated identical jobs, the reserve applies once to the spool. Saved weights stay in this browser.</p>',
    inputs: `<section><h2 class="heading">On the scale</h2>
      <div class="spoolLookup">
        <div class="row">
          <label for="spoolSearch">Manufacturer</label>
          <button class="quiet" type="button" id="manualSpool">Unknown manufacturer</button>
        </div>
        <div class="control">
          <input type="search" id="spoolSearch" role="combobox" placeholder="Search by brand or spool type"
            aria-autocomplete="list" aria-controls="spoolMatches" aria-expanded="false"
            autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">
        </div>
        <ul id="spoolMatches" role="listbox" aria-label="Spool options" hidden></ul>
        <span id="matchCount" role="status"></span>
        <p hidden id="spoolInfo" class="note" role="status"></p>
      </div>
      <div class="fields">
      ${field('gross', 'Loaded spool', 485, 'g')}${field('tare', 'Empty spool', '', 'g')}
      ${field('reserve', 'Reserve', 15, 'g')}
      <div class="field"><label for="savedSpool">Saved spool</label><div class="control"><select id="savedSpool"><option value="">Custom</option></select></div></div></div>
      <details><summary>Save or remove empty spool weights</summary>
      <div class="inline">${field('spoolName', 'Spool name', '', '', 'text')}<button class="compact" id="saveTare">Save weight</button><button class="quiet" id="removeTare">Remove</button></div>
      <p class="formStatus" id="spoolStatus" role="status"></p></details>
      </section><section><div class="row heading"><h2>Print requirement</h2><button class="quiet" id="useJob">Use pricing details</button></div>
      <div class="fields">${field('weight', 'Grams per item', 125, 'g')}${field('runs', 'Items needed', 2, '', 'numeric')}</div>
      <p class="note" id="weightHint">Include supports and purge in your slicer estimate.</p>
      <div class="inline"><button class="compact" id="weightMode">Use whole batches</button></div></section>`,
    setup(el, refresh) {
      const select = $('savedSpool'),
        status = $('spoolStatus')
      let presets = []
      try {
        const saved = JSON.parse(localStorage.getItem(storage))
        if (Array.isArray(saved))
          presets = saved.filter(
            (p) => p && typeof p.name === 'string' && Number.isFinite(p.weight) && p.weight >= 0,
          )
      } catch {}
      function fill(selected = '') {
        select.replaceChildren(new Option('Custom', ''))
        presets.forEach(({ name, weight }, i) =>
          select.add(new Option(name + ' · ' + weight + ' g', String(i))),
        )
        select.value = selected
        $('removeTare').disabled = select.value === ''
      }
      function store(next, selected, message) {
        try {
          localStorage.setItem(storage, JSON.stringify(next))
        } catch {
          status.textContent = 'Storage is unavailable in this browser.'
          return
        }
        presets = next
        fill(selected)
        status.textContent = message
      }
      fill()
      $('spoolName').maxLength = 40
      $('saveTare').onclick = () => {
        const name = $('spoolName').value.trim()
        if (!name) {
          status.textContent = 'Enter a spool name first.'
          return
        }
        let weight
        try {
          weight = num('tare')
        } catch (e) {
          status.textContent = e.message
          return
        }
        const next = presets.filter((p) => p.name !== name)
        next.push({ name, weight })
        store(next, String(next.length - 1), 'Saved on this device.')
      }
      $('removeTare').onclick = () => {
        if (select.value !== '')
          store(
            presets.filter((_, i) => i !== +select.value),
            '',
            'Removed from this device.',
          )
      }
      const clearLookup = setupSpoolLookup(() => {
        if (select.value !== '') $('spoolName').value = ''
        clearPreset()
        refresh()
      })
      select.onchange = () => {
        const p = presets[select.value]
        if (p) {
          clearLookup()
          $('tare').value = p.weight
          $('spoolName').value = p.name
        }
        $('removeTare').disabled = !p
        status.textContent = ''
        refresh()
      }
      $('tare').oninput = () => {
        clearLookup()
        clearPreset()
      }
      function clearPreset() {
        select.value = ''
        $('removeTare').disabled = true
        status.textContent = ''
      }
      function mode(whole) {
        $('weightMode').dataset.batch = String(whole)
        $('weightMode').textContent = whole ? 'Use individual items' : 'Use whole batches'
        $('weight').labels[0].textContent = whole ? 'Grams per batch' : 'Grams per item'
        $('runs').labels[0].textContent = whole ? 'Batches needed' : 'Items needed'
        $('weightHint').textContent = whole
          ? 'Enter the full slicer total once per batch, including supports and purge.'
          : 'Include supports and purge in your slicer estimate.'
      }
      $('weightMode').onclick = () => {
        mode($('weightMode').dataset.batch !== 'true')
        refresh()
      }
      $('useJob').onclick = () => {
        mode(batch)
        $('weight').value = read('grams')
        $('runs').value = batch ? 1 : read('quantity')
        refresh()
      }
    },
    calculate() {
      if (!read('tare'))
        return '<p class="note">Select a spool or enter its empty weight to check how much filament is left.</p>'
      const gross = Math.round(num('gross') * 100),
        tare = Math.round(num('tare') * 100),
        reserve = Math.round(num('reserve') * 100)
      if (tare > gross) fail('tare', 'The empty spool cannot weigh more than the loaded spool.')
      if (reserve > gross - tare)
        fail('reserve', 'The reserve exceeds the filament left. Reduce the reserve.')
      const available = gross - tare - reserve,
        per = Math.round(num('weight', 0.01) * 100),
        required = per * count('runs')
      // All intermediate weights are hundredths of a gram.
      const left = available - required,
        capacity = Math.floor(available / per)
      const g = (n) => fmt(n / 100) + ' g'
      const split = 300 * Math.min(1, available / required)
      const unit = $('weightMode').dataset.batch === 'true' ? 'batch' : 'item'
      return (
        headline(
          left < 0 ? 'More filament needed' : 'Usable filament after printing',
          g(Math.abs(left)) + (left < 0 ? ' short' : ' left'),
          left < 0 ? 'negative' : 'positive',
        ) +
        `<svg class="viz" viewBox="0 0 348 94" aria-hidden="true"><text x="24" y="29">Order covered</text><text x="324" y="29" text-anchor="end">${Math.floor(split / 3)}%</text>
        <rect x="24" y="47" width="300" height="18" rx="4" fill="#68384a"/><rect x="24" y="47" width="${split}" height="18" rx="4" fill="var(--green)"/></svg>` +
        lines([
          ['Filament on spool', g(gross - tare)],
          ['Usable after reserve', g(available)],
          ['Needed for this order', g(required)],
          ['Maximum complete ' + (unit === 'item' ? 'items' : 'batches'), fmt(capacity)],
        ]) +
        `<p class="note">The ${g(reserve)} reserve stays on the spool.</p><p class="note"><a href="./tools/leftover-filament.html#left=${(gross-tare)/100}&amp;keep=${reserve/100}">Find small prints for this spool →</a></p>` +
        (!$('spoolInfo').hidden && Math.abs(left) <= 1500
          ? '<p class="note">Close call. Weigh an identical empty spool before relying on this estimate.</p>'
          : '')
      )
    },
  })
})()
