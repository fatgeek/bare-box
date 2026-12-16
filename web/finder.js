'use strict'
const picked = byId('files')
let own = [],
  request = 0
const grams = (n) => (n / 100).toFixed(2) + ' g'
function refresh() {
  const left = byId('left'),
    reserve = byId('keep')
  const budget = Math.round(left.valueAsNumber * 100) - Math.round(reserve.valueAsNumber * 100)
  const valid =
    Number.isFinite(budget) && left.validity.valid && reserve.validity.valid && budget >= 0
  const kind = byId('material').value
  byId('available').textContent = valid ? grams(budget) : 'Check weights'
  const match = catalog
    .map((item) => ({ ...item, mass: Math.round(item[kind] * 100) }))
    .filter((item) => valid && item.mass <= budget)
    .sort((a, b) => b.mass - a.mass)
  byId('matches').textContent = valid
    ? match.length
      ? match.length + (match.length === 1 ? ' idea' : ' ideas') + ' within budget'
      : 'No sample fits this budget'
    : 'Enter valid weights with reserve ≤ filament left'
  // Only the checked-in catalog enters markup. Local filenames are text only.
  byId('catalog').innerHTML = match
    .map(
      ({ key, name, detail, mass }) =>
        `<article class="card"><img src="../models/${key}.webp" width="480" height="340" alt="">
      <h3>${name}</h3><p>${detail}</p>
      <div class="line"><strong>${grams(mass)}</strong><a href="../models/${key}.stl" download aria-label="Download ${name} STL">Download STL ↓</a></div>
      <small>${grams(budget - mass)} left above reserve</small></article>`,
    )
    .join('')
  byId('uploads').replaceChildren(
    ...own.map(({ label, mass }) => {
      const row = document.createElement('div')
      row.className = 'fileRow'
      row.textContent =
        label +
        ' · ' +
        (mass
          ? grams(mass) +
            (valid
              ? mass <= budget
                ? ' · Fits with ' + grams(budget - mass) + ' to spare'
                : ' · Short by ' + grams(mass - budget)
              : '')
          : 'No usable weight. Check the slicer summary or try a sliced export with grams.')
      return row
    }),
  )
}
byId('choose').onclick = () => picked.click()
picked.onchange = async () => {
  const files = [...picked.files],
    id = ++request
  picked.value = ''
  own = []
  if (files.length > 20) {
    byId('uploads').textContent = 'Choose at most 20 files at a time.'
    return
  }
  byId('uploads').textContent = 'Reading files…'
  for (const file of files) {
    let plates
    try {
      plates = await slicer.load(file)
    } catch {
      plates = [{}]
    }
    if (id !== request) return
    for (const plate of plates) {
      const label = file.name + (plates.length > 1 ? ' · Plate ' + plate.index : '')
      const mass = Math.ceil(plate.grams * 100 - 1e-8)
      own.push({ label, mass: Number.isSafeInteger(mass) && mass > 0 ? mass : 0 })
    }
  }
  refresh()
}
for (const id of ['left', 'keep', 'material']) byId(id).addEventListener('input', refresh)
const parameters = new URLSearchParams(location.hash.slice(1))
for (const key of ['left', 'keep']) if (parameters.has(key)) byId(key).value = parameters.get(key)
refresh()
