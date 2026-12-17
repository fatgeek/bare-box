// SPDX-License-Identifier: MPL-2.0
'use strict'
;(() => {
  const input = byId('file'),
    drop = byId('drop'),
    select = byId('objects')
  const status = byId('status'),
    save = byId('export')
  const workerURL = document.currentScript.dataset.worker
  const local = workerURL ? null : meshConverter(slicer)
  let worker, bytes, stem, parts, request = 0
  function show(result) {
    if (result.id !== request) return
    if (result.names) {
      result.names.forEach((name, i) => select.add(new Option(i + 1 + ' · ' + name.slice(0, 100))))
      select.disabled = false
    }
    bytes = result.bytes
    byId('geometry').querySelector('strong').textContent = result.geometry || '—'
    status.textContent = result.status
    save.disabled = !bytes
  }
  async function run(file) {
    const id = ++request
    const index = select.selectedIndex
    bytes = null
    save.disabled = true
    status.textContent = file ? 'Reading project…' : 'Converting…'
    byId('geometry').querySelector('strong').textContent = '—'
    if (workerURL) {
      if (file) {
        worker?.terminate()
        worker = new Worker(workerURL)
        worker.onmessage = e => show(e.data)
        worker.onerror = () => {
          select.disabled = true
          show({ id: request, status: 'Conversion stopped. Reload the page and try a smaller 3MF.' })
        }
      }
      worker.postMessage({ id, file, index })
      return
    }
    try {
      if (file) {
        const found = await local.load(file)
        if (id !== request) return
        parts = found
      }
      show({ id, names: file && parts.map(p => p.name), ...local.convert(parts, index) })
    } catch (e) {
      show({ id, status: local.message(e) })
    }
  }
  function open(file) {
    if (!file) return
    stem = file.name.slice(0, -4)
    select.disabled = true
    select.replaceChildren(new Option('Entire build'))
    run(file)
  }
  drop.onclick = () => input.click()
  drop.ondragover = (e) => e.preventDefault()
  drop.ondrop = (e) => {
    e.preventDefault()
    open(e.dataTransfer.files[0])
  }
  input.onchange = () => {
    open(input.files[0])
    input.value = ''
  }
  select.onchange = () => run()
  save.onclick = () =>
    saveSTL(bytes, stem + (select.selectedIndex ? '-part-' + select.selectedIndex : ''))
})()
