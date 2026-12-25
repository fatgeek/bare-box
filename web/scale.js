// SPDX-License-Identifier: MPL-2.0
'use strict'
;(() => {
  const { field, register, fail, num, headline, lines } = tools
  const units = { mm: 1, cm: 10, in: 25.4 }
  const size = (id, label, val, unit) => `<div class="sizeRow"><div>${field(id, label, val)}</div>
   <div class="field"><label for="${id}Unit">Unit</label><div class="control"><select id="${id}Unit" aria-label="${label} unit">${Object.keys(
     units,
   )
     .map((u) => '<option ' + (u === unit ? 'selected' : '') + '>' + u + '</option>')
     .join('')}</select></div></div></div>`
  const nice = (n) => n.toLocaleString('en-US', { maximumFractionDigits: 5 })
  register({
    id: 'scale',
    title: 'Scale calculator',
    subtitle: 'Enter the current size and the size you want along the same axis.',
    help: '<p>Use the original size at 100%. Divide the target length by the original length in the same units, then multiply by 100. A 50 mm edge resized to 3 inches needs 152.4% scale.</p><p>With uniform scaling, every opening and clearance also changes. Check any mating parts before printing.</p>',
    inputs: `<section><h2 class="heading">Model dimensions</h2>
      ${size('fromSize', 'Original length', 50, 'mm')}
      <button id="swapSize" class="quiet">Swap dimensions</button>
      ${size('toSize', 'Target length', 3, 'in')}
      <p class="note">Use the original file at 100% scale. The two measurements can use different units.</p>
      </section>`,
    setup(el, refresh) {
      el.addEventListener('click', async (event) => {
        const button = event.target.closest('#copyScale')
        if (!button) return
        const value = button.dataset.value
        try {
          await copyText(value)
          button.textContent = 'Copied'
          setTimeout(() => {
            button.textContent = 'Copy value'
          }, 1700)
        } catch {
          modal(
            'Copy scale value',
            '<textarea id="manual" aria-label="Scale percentage" readonly></textarea>',
          )
          $('manual').value = value
          $('manual').select()
        }
      })
      $('swapSize').onclick = () => {
        for (const post of ['', 'Unit']) {
          const a = $('fromSize' + post),
            b = $('toSize' + post)
          ;[a.value, b.value] = [b.value, a.value]
        }
        refresh()
      }
    },
    calculate() {
      const readMM = (id) => num(id, 0.0001, 1e6, 5) * units[$(id + 'Unit').value]
      const a = readMM('fromSize'),
        b = readMM('toSize'),
        ratio = b / a,
        percent = ratio * 100
      if (!Number.isFinite(ratio) || ratio < 0.000001)
        fail('toSize', 'Check the units. This scale is too small for a slicer.')
      const length = (n) => 28 + Math.max(1, (168 * n) / Math.max(a, b))
      return (
        '<div class="scaleValue"><div>' +
        headline('Uniform scale', nice(percent) + '%') +
        '</div>' +
        '<button type="button" class="quiet" id="copyScale" data-value="' +
        Number(percent.toFixed(5)) +
        '">Copy value</button></div>' +
        `<svg class="measure" viewBox="0 0 360 115" aria-hidden="true">
        <path stroke="#afbfbd" d="M28 23 H${length(a)}" stroke-width="5"/>
        <path stroke="var(--accent)" d="M28 72 H${length(b)}" stroke-width="5"/>
        <path stroke="#708684" stroke-width="1" d="M28 4V95" />
        <text x="222" y="28" fill="#afbfbd">Original</text>
        <text x="222" y="77" fill="var(--accent)">Target</text></svg>` +
        lines([
          ['Original', nice(a) + ' mm'],
          ['Target', nice(b) + ' mm'],
          ['Target in inches', nice(b / 25.4) + ' in'],
        ]) +
        '<p class="note">Enter the percentage with uniform scaling enabled. Check that holes and clearances still fit.</p>'
      )
    },
  })
})()
