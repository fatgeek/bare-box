// SPDX-License-Identifier: MPL-2.0
'use strict'
const chart = Array.from(document.querySelectorAll('.insertChart tbody tr'))
const part = byId('part'),
  hole = byId('hole'),
  depth = byId('depth')
chart.forEach((row, i) => part.add(new Option('CNC Kitchen ' + row.cells[0].textContent, i)))
part.add(new Option('Custom dimensions', 'custom'))
part.value = '2'
let diameters
function update() {
  const valid = hole.checkValidity() && depth.checkValidity()
  byId('coupon').disabled = !valid
  byId('bore').textContent = valid ? hole.value + ' × ' + depth.value + ' mm' : 'Check dimensions'
  if (!valid) {
    byId('samples').textContent = 'Use a bore of 1–25 mm and a depth of 1–40 mm.'
    return
  }
  diameters = [-2, -1, 0, 1, 2].map((step) => (Math.round(hole.value * 100) + step * 10) / 100)
  byId('samples').textContent =
    'Five labeled holes from ' +
    diameters[0].toFixed(2) +
    ' to ' +
    diameters[4].toFixed(2) +
    ' mm in 0.10 mm steps. Print at 100% scale and measure the bores to find the closest match.'
}
function selectPart() {
  const row = chart[part.value]
  for (const item of chart) item.classList.toggle('active', item === row)
  hole.readOnly = depth.readOnly = !!row
  if (row) {
    hole.value = row.cells[2].textContent
    depth.value = row.cells[3].textContent
  }
  update()
}
part.addEventListener('change', selectPart)
hole.oninput = depth.oninput = update
byId('coupon').onclick = () => {
  const pitch = Math.max(19.2, Math.ceil(diameters[4] + 6))
  saveSTL(gaugeMesh.stl(diameters, pitch, Number(depth.value)), 'bore-test-' + hole.value + 'mm')
}
selectPart()
