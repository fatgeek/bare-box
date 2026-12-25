// SPDX-License-Identifier: MPL-2.0
;(() => {
  const list = document.getElementById('modelList')
  const search = document.getElementById('modelQuery')
  const clear = document.getElementById('clear')
  const box = document.getElementById('box')
  const preview = document.getElementById('designView')
  const launch = document.getElementById('previewBox')
  launch.onclick = () => preview.showModal()
  const status = document.getElementById('outcome')
  const order = [
    'tray',
    'bobbin',
    'bookmark',
    'cup',
    'stringing',
    'plant',
    'coaster',
    'stand',
    'washer',
    'spacer',
    'tag',
  ]
  const models = order.map((key) => catalog.find((m) => m.key === key)).filter(Boolean)
  for (const m of models) {
    const part = document.createElement('article')
    part.innerHTML =
      '<a href="./' +
      m.key +
      '.stl" download aria-label="Download ' +
      m.name +
      ' STL"><img src="./' +
      m.key +
      '.webp" width="540" height="336" alt="" loading="lazy"><div><h3>' +
      m.name +
      '</h3><span>STL ↓</span></div></a><p>' +
      m.detail +
      '</p>'
    list.append(part)
  }
  function filter() {
    const q = search.value.toLowerCase().trim().split(/\s+/)
    const show = (el, text) => {
      el.hidden = !q.every((term) => text.toLowerCase().includes(term))
      return !el.hidden
    }
    clear.hidden = !search.value
    clear.previousElementSibling.hidden = !!search.value
    const picked = show(box, box.textContent + ' preview storage')
    let n = 0
    for (const [i, m] of models.entries())
      if (show(list.children[i], m.key + ' ' + m.name + ' ' + m.detail)) n++
    list.previousElementSibling.hidden = !n
    status.textContent = n || picked ? '' : 'No matching models. Try a part name or dimension.'
  }
  search.oninput = filter
  clear.onclick = () => {
    search.value = ''
    filter()
    search.focus()
  }
  search.onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      clear.click()
    }
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault()
      document.querySelector('#library article:not([hidden]) :is(#previewBox,a)')?.click()
    }
  }
})()
