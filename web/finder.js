// SPDX-License-Identifier: MPL-2.0
'use strict'
const picked = byId('files')
let own = [],
  request = 0
const grams = (n) => (n / 100).toFixed(2) + ' g'
function modelCard(item, budget) {
  const card = document.createElement('article')
  card.className = 'card'
  card.innerHTML = `<h3></h3><p></p>
    <div class="line"><strong>${grams(item.mass)}</strong><a></a></div>
    <small>${grams(budget - item.mass)} left above reserve</small>`
  card.querySelector('h3').textContent = item.name
  card.querySelector('p').textContent = item.detail
  const link = card.querySelector('a')
  if (item.page) {
    const source = document.createElement('div')
    source.className = 'modelSource'
    source.textContent = item.page.hostname
    card.prepend(source)
    link.href = item.page.href
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.textContent = 'View model ↗'
    link.setAttribute('aria-label', 'View model on ' + item.page.hostname + ' — ' + item.name)
  } else {
    const image = new Image(480, 340)
    image.alt = '' // The adjacent name and dimensions already describe this model.
    image.src = item.thumbnail || '../models/' + item.key + '.webp'
    card.prepend(image)
    link.href = '../models/' + item.key + '.stl'
    link.download = ''
    link.textContent = 'Download STL ↓'
    link.setAttribute('aria-label', 'Download ' + item.name + ' STL')
  }
  return card
}
function refresh() {
  const left = byId('left'),
    reserve = byId('keep')
  const budget = Math.round(left.valueAsNumber * 100) - Math.round(reserve.valueAsNumber * 100)
  const valid =
    Number.isFinite(budget) && left.validity.valid && reserve.validity.valid && budget >= 0
  const kind = byId('material').value
  byId('available').textContent = valid ? grams(budget) : 'Check weights'
  // Invalid external pages must never fall back to a local STL.
  const pages = externalModels
    .map((item) => ({ ...item, page: modelPageUrl(item.modelUrl) }))
    .filter((item) => item.page && Number.isFinite(item[kind]) && item[kind] > 0)
  const match = catalog
    .concat(pages)
    .map((item) => ({ ...item, mass: Math.round(item[kind] * 100) }))
    .filter((item) => valid && item.mass <= budget)
    .sort((a, b) => b.mass - a.mass)
  byId('matches').textContent = valid
    ? match.length
      ? match.length + (match.length === 1 ? ' idea' : ' ideas') + ' within budget'
      : 'No sample fits this budget'
    : 'Enter valid weights with reserve ≤ filament left'
  byId('catalog').replaceChildren(...match.map((item) => modelCard(item, budget)))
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
