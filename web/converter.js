'use strict'
;(() => {
  const input = byId('file'),
    drop = byId('drop'),
    select = byId('objects')
  const status = byId('status'),
    save = byId('export')
  let parts = [],
    bytes,
    request = 0,
    stem
  const fail = (message) => {
    throw new RangeError(message || 'Invalid or unsupported 3MF geometry.')
  }
  const unitScale = new Map(
    Object.entries({
      micron: 0.001,
      millimeter: 1,
      centimeter: 10,
      inch: 25.4,
      foot: 304.8,
      meter: 1000,
    }),
  )
  const children = (node, name) =>
    Array.from(node?.children || []).filter((n) => n.localName === name)
  const child = (node, name) => children(node, name)[0]
  const numeric = (s) => {
    if (!s?.trim() || !Number.isFinite(Number(s))) fail()
    return Number(s)
  }
  function matrix(node) {
    if (!node.hasAttribute('transform')) return [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]
    const result = node.getAttribute('transform').trim().split(/\s+/).map(numeric)
    if (result.length !== 12) fail()
    return result
  }
  function transform([x, y, z], m) {
    return [0, 1, 2].map((i) => x * m[i] + y * m[i + 3] + z * m[i + 6] + m[i + 9])
  }
  const determinant = ([a, b, c, d, e, f, g, h, i]) =>
    a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g)
  function parse(text) {
    if (/<!DOCTYPE|<!ENTITY/i.test(text)) fail('Unsupported XML declarations.')
    const doc = new DOMParser().parseFromString(text, 'application/xml')
    if (doc.querySelector('parsererror')) fail('Could not read model XML.')
    return doc.documentElement
  }
  // Resolve package paths only. Never fetch resources referenced by a file.
  function path(name, base = '') {
    if (/[:?#\\]/.test(name)) fail()
    const segments = name.startsWith('/') ? [] : base.split('/').slice(0, -1)
    for (const segment of name.toLowerCase().split('/')) {
      if (segment === '..') {
        if (!segments.length) fail()
        segments.pop()
      } else if (segment && segment !== '.') segments.push(segment)
    }
    return segments.join('/')
  }
  async function unpack(file) {
    const zip = await slicer.models(file)
    const models = new Map(),
      instances = []
    let start = '3d/3dmodel.model'
    if (zip.names.includes('_rels/.rels')) {
      const rels = parse(await zip.read('_rels/.rels'))
      const root = children(rels, 'Relationship').find((n) =>
        n.getAttribute('Type')?.endsWith('/3dmodel'),
      )
      if (root) start = path(root.getAttribute('Target'))
    }
    if (!zip.names.includes(start)) {
      const candidates = zip.names.filter((n) => n.endsWith('.model'))
      if (candidates.length !== 1)
        fail('No clear model entry point. Choose a 3MF with editable geometry.')
      start = candidates[0]
    }
    let total = 0,
      nodes = 0,
      points = 0
    async function model(name) {
      if (!models.has(name)) {
        if (!zip.names.includes(name)) fail('Missing component in the 3MF package.')
        const text = await zip.read(name)
        if ((text.match(/</g) || []).length > 500000)
          fail('Too many XML elements. Export fewer parts.')
        const doc = parse(text)
        const scale = unitScale.get(doc.getAttribute('unit') || 'millimeter')
        if (doc.localName !== 'model' || !scale) fail()
        const objects = new Map()
        for (const el of children(child(doc, 'resources'), 'object')) {
          const id = el.getAttribute('id')
          if (!id || objects.has(id)) fail()
          objects.set(id, el)
        }
        models.set(name, { doc, scale, objects })
      }
      return models.get(name)
    }
    const root = await model(start)
    async function visit(node, fileName, chain) {
      if (chain.length > 32 || ++nodes > 5000)
        fail('Nested components are too complex or circular.')
      const ref = Array.from(node.attributes).find((a) => a.localName === 'path')
      if (ref) fileName = path(ref.value, fileName)
      const { objects, scale } = await model(fileName)
      if (scale !== root.scale) fail('Mixed units across model files. Export one unit system.')
      const obj = objects.get(node.getAttribute('objectid'))
      if (!obj) fail('A component references an unavailable object.')
      const transforms = [matrix(node), ...chain]
      const mesh = child(obj, 'mesh')
      if (!mesh) {
        const items = children(child(obj, 'components'), 'component')
        if (!items.length) fail('Only triangle meshes and their components are supported.')
        for (const part of items) await visit(part, fileName, transforms)
        return
      }
      const verts = child(mesh, 'vertices'),
        faces = child(mesh, 'triangles')
      if (!verts || !faces || !faces.childElementCount) fail()
      points += verts.childElementCount
      total += faces.childElementCount
      if (total > 500000 || points > 500000 || instances.length >= 500)
        fail('Large build. Export fewer instances or a simpler mesh.')
      const mirrored = transforms.reduce((v, m) => v * determinant(m), 1) < 0
      const vertices = children(verts, 'vertex').map((v) => {
        const raw = ['x', 'y', 'z'].map((k) => numeric(v.getAttribute(k)))
        const point = transforms.reduce(transform, raw).map((n) => Math.fround(n * scale))
        if (!point.every((n) => Number.isFinite(n) && Math.abs(n) < 1e7)) fail()
        return point
      })
      const triangles = children(faces, 'triangle').map((t) => {
        const indexes = ['v1', 'v2', 'v3'].map((k) => numeric(t.getAttribute(k)))
        if (!indexes.every((i) => Number.isInteger(i) && vertices[i])) fail()
        if (mirrored) indexes.reverse()
        return indexes.map((i) => vertices[i])
      })
      if (triangles.length !== faces.childElementCount) fail()
      instances.push({
        name: obj.getAttribute('name') || 'Object ' + obj.getAttribute('id'),
        triangles,
      })
    }
    const items = children(child(root.doc, 'build'), 'item')
    if (!items.length) fail('The project has no placed mesh. Choose a 3MF with model data.')
    for (const item of items) await visit(item, start, [])
    return instances
  }
  function convert() {
    bytes = null
    save.disabled = true
    const selected = select.selectedIndex ? [parts[select.selectedIndex - 1]] : parts
    const count = selected.reduce((n, p) => n + p.triangles.length, 0)
    const buffer = new ArrayBuffer(84 + 50 * count),
      view = new DataView(buffer)
    const min = [Infinity, Infinity, Infinity],
      max = min.map((v) => -v)
    let offset = 84,
      valid = 0
    for (const part of selected)
      for (const [a, b, c] of part.triangles) {
        const [x, y, z] = b.map((n, i) => n - a[i]),
          [u, v, w] = c.map((n, i) => n - a[i])
        const normal = [y * w - z * v, z * u - x * w, x * v - y * u],
          length = Math.hypot(...normal)
        if (!length) continue
        for (const point of [a, b, c])
          for (let i = 0; i < 3; i++) {
            min[i] = Math.min(min[i], point[i])
            max[i] = Math.max(max[i], point[i])
          }
        for (const n of [...normal.map((n) => n / length), ...a, ...b, ...c]) {
          view.setFloat32(offset, n, true)
          offset += 4
        }
        offset += 2
        valid++
      }
    byId('geometry').querySelector('strong').textContent = valid
      ? max.map((n, i) => Number((n - min[i]).toFixed(3))).join(' × ') + ' mm'
      : '—'
    if (!valid) {
      status.textContent = 'No nonzero triangles in this selection.'
      return
    }
    view.setUint32(80, valid, true)
    bytes = buffer.slice(0, offset)
    status.textContent =
      selected.length +
      (selected.length === 1 ? ' mesh instance · ' : ' mesh instances · ') +
      valid.toLocaleString() +
      ' triangles' +
      (count === valid ? '' : ' · ' + (count - valid) + ' zero-area triangles skipped')
    save.disabled = false
  }
  async function open(file) {
    if (!file) return
    const current = ++request
    parts = []
    bytes = null
    save.disabled = select.disabled = true
    select.replaceChildren(new Option('Entire build'))
    byId('geometry').querySelector('strong').textContent = '—'
    status.textContent = 'Reading project…'
    try {
      if (!/\.3mf$/i.test(file.name)) fail('Choose a .3mf file.')
      const found = await unpack(file)
      if (current !== request) return
      parts = found
      stem = file.name.slice(0, -4)
      parts.forEach((p, i) => select.add(new Option(i + 1 + ' · ' + p.name.slice(0, 100))))
      select.disabled = false
      convert()
    } catch (e) {
      if (current === request)
        status.textContent =
          e instanceof RangeError && !/G-code|slice summary/.test(e.message)
            ? e.message
            : 'Unable to read this 3MF. Check the archive or export a smaller mesh project.'
    }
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
  select.onchange = convert
  save.onclick = () =>
    saveSTL(bytes, stem + (select.selectedIndex ? '-part-' + select.selectedIndex : ''))
})()
