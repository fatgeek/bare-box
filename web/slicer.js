// SPDX-License-Identifier: MPL-2.0
'use strict'
// Read slicer summaries only. Never interpret motion commands or unpack models.
const slicer = (() => {
  const MiB = 1024 * 1024
  const decode = (bytes) => new TextDecoder().decode(bytes)
  const invalid = (message) => {
    throw new RangeError(message)
  }
  const positive = (value) => {
    const n = Number(value)
    return Number.isFinite(n) && n > 0 ? n : 0
  }
  const sum = (items) => items.reduce((a, b) => a + b, 0)
  function seconds(text = '') {
    text = text.trim().toLowerCase()
    if (/^\d+(\.\d+)?$/.test(text)) return positive(text)
    if (/^\d+:[0-5]\d:[0-5]\d$/.test(text)) {
      const [h, m, s] = text.split(':').map(Number)
      return h * 3600 + m * 60 + s
    }
    const parts = [
      ...text.matchAll(
        /(\d+(?:\.\d+)?)\s*(days?|d|hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)/g,
      ),
    ]
    if (
      parts
        .map((p) => p[0])
        .join('')
        .replace(/\s/g, '') !== text.replace(/\s/g, '')
    )
      return 0
    return sum(parts.map((p) => Number(p[1]) * { d: 86400, h: 3600, m: 60, s: 1 }[p[2][0]]))
  }
  function parse(text, binary = false) {
    const meta = new Map(),
      volumes = []
    for (const raw of text.split(/[\r\n]+/)) {
      if (raw.length > 4096 || (!binary && !raw.trimStart().startsWith(';'))) continue
      for (const part of raw.split(';')) {
        const m = part.match(/^\s*([^:=]{1,90})[:=]\s*(.*?)\s*$/)
        if (!m) continue
        const key = m[1].trim().toLowerCase().replace(/\s+/g, ' ')
        if (!meta.has(key)) meta.set(key, m[2])
        if (/^extruder_train\.\d+\.material\.volume_used$/.test(key)) volumes.push(positive(m[2]))
      }
    }
    const get = (key) => meta.get(key) || ''
    const list = (key) =>
      get(key)
        .split(',')
        .map((s) => positive(s.trim().replace(/\s*g$/i, '')))
    const total = (key) => sum(list(key))
    // Prefer a single job total over its individual filament and tower lines.
    let grams =
      total('total filament used [g]') ||
      total('total filament weight [g]') ||
      total('filament used [g]') ||
      total('filament weight [g]')
    let volume = total('filament used [cm3]') || sum(volumes) / 1000
    let length = total('filament used [mm]')
    const used = get('filament used')
      .split(',')
      .map((s) => s.trim().match(/^(\d+(?:\.\d+)?)\s*(mm3|mm³|cm3|cm³|m|mm|g)$/i))
    if (used.every(Boolean)) {
      const values = (re) => sum(used.filter((p) => re.test(p[2])).map((p) => positive(p[1])))
      grams ||= values(/^g$/i)
      volume ||= values(/^cm[³3]$/i) + values(/^mm[³3]$/i) / 1000
      length ||= Math.round((values(/^m$/i) * 1000 + values(/^mm$/i)) * 1e6) / 1e6
    }
    const density = list('filament_density'),
      diameter = list('filament_diameter')
    const unique = (items) => (items.length && items.every((x) => x === items[0]) ? items[0] : 0)
    const time =
      [
        'total estimated time',
        'total estimated printing time',
        'estimated printing time (normal mode)',
        'estimated printing time',
        'estimated print time',
        'estimated build time',
        'print time',
        'time',
        'print.time',
        'total time',
        'model printing time',
      ]
        .map((k) => seconds(get(k)))
        .find(Boolean) || 0
    const material = get('filament_type')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => /^[\w +.-]{1,22}$/.test(s))
    return {
      time,
      grams,
      volume,
      length,
      density: unique(density),
      diameter: unique(diameter),
      material: [...new Set(material)].slice(0, 5).join(', '),
    }
  }
  const view = async (file, start, size) => {
    if (start < 0 || size < 0 || start + size > file.size)
      invalid('This file is incomplete. Export a new sliced file.')
    return new DataView(await file.slice(start, start + size).arrayBuffer())
  }
  async function unpack(blob, format, limit, partial = false) {
    if (!globalThis.DecompressionStream) invalid('Use a recent browser or export plain G-code.')
    const reader = blob.stream().pipeThrough(new DecompressionStream(format)).getReader()
    const output = new Uint8Array(limit)
    let pos = 0
    try {
      while (pos < limit) {
        const { value, done } = await reader.read()
        if (done) break
        if (value.length > limit - pos && !partial)
          invalid('Slicer metadata is too large. Export plain G-code.')
        const chunk = value.subarray(0, limit - pos)
        output.set(chunk, pos)
        pos += chunk.length
      }
      if (!partial && (pos !== limit || !(await reader.read()).done))
        invalid('Incomplete slicer metadata.')
      return output.subarray(0, pos)
    } finally {
      await reader.cancel().catch(() => {})
    }
  }
  async function bgcode(file) {
    const header = await view(file, 0, 10)
    const checks = header.getUint16(8, true)
    if (header.getUint32(4, true) !== 1 || checks > 1)
      invalid('Unsupported BGCODE version. Export plain G-code.')
    let pos = 10,
      found = {}
    for (let i = 0; i < 32 && pos + 14 <= file.size; i++) {
      const b = await view(file, pos, 14),
        type = b.getUint16(0, true),
        compression = b.getUint16(2, true)
      if (type === 1) break
      const size = b.getUint32(4, true),
        packed = compression ? b.getUint32(8, true) : size
      const start = pos + (compression ? 12 : 8) + (type === 5 ? 6 : 2)
      pos = start + packed + checks * 4
      if (pos > file.size) invalid('Incomplete BGCODE. Export the sliced file again.')
      if ([3, 4].includes(type) && size <= MiB && packed <= 2 * MiB && compression <= 1) {
        const block = file.slice(start, start + packed)
        const info = parse(
          decode(compression ? await unpack(block, 'deflate', size) : await block.arrayBuffer()),
          true,
        )
        for (const [key, value] of Object.entries(info)) if (value) found[key] = value
        if (found.time && found.grams) return found
      }
    }
    if (found.time || found.grams || found.length || found.volume) return found
    invalid('No readable print summary in this BGCODE. Export plain G-code.')
  }
  async function textGcode(file) {
    if (file.size <= 2 * MiB) return parse(await file.text())
    const head = await file.slice(0, MiB).text(),
      tail = await file.slice(-MiB).text()
    return parse(head.slice(0, head.lastIndexOf('\n')) + '\n' + tail.slice(tail.indexOf('\n') + 1))
  }
  // ZIP central directory lets us read only the slice summary, even for large projects.
  async function archive(file, modelsOnly = false) {
    const size = Math.min(65557, file.size),
      tail = await view(file, file.size - size, size)
    let p = size - 22
    while (
      p >= 0 &&
      (tail.getUint32(p, true) !== 0x06054b50 || p + 22 + tail.getUint16(p + 20, true) !== size)
    )
      p--
    if (p < 0) invalid('Invalid 3MF archive. Export a sliced plate or G-code.')
    const count = tail.getUint16(p + 10, true),
      bytes = tail.getUint32(p + 12, true),
      offset = tail.getUint32(p + 16, true)
    if (count > 10000 || bytes > 8 * MiB)
      invalid('This archive is too complex. Export a single plate as G-code.')
    const dir = await view(file, offset, bytes),
      entries = []
    const models = new Map()
    let config
    for (let i = 0, j = 0; i < count; i++) {
      if (j + 46 > bytes || dir.getUint32(j, true) !== 0x02014b50) invalid('Invalid 3MF directory.')
      const len = dir.getUint16(j + 28, true)
      const name = decode(new Uint8Array(dir.buffer, j + 46, len)).toLowerCase()
      const item = {
        method: dir.getUint16(j + 10, true),
        packed: dir.getUint32(j + 20, true),
        size: dir.getUint32(j + 24, true),
        pos: dir.getUint32(j + 42, true),
      }
      if (modelsOnly && (name.endsWith('.model') || name === '_rels/.rels')) {
        if (models.has(name)) invalid('Duplicate model entry.')
        models.set(name, item)
      }
      if (name === 'metadata/slice_info.config') config = item
      if (/^(?:metadata\/)?[^/]+\.gcode$/.test(name) && item.size) entries.push({ ...item, name })
      j += 46 + len + dir.getUint16(j + 30, true) + dir.getUint16(j + 32, true)
    }
    async function extract(item, partial) {
      const limit = modelsOnly ? 24 * MiB : 2 * MiB
      const h = await view(file, item.pos, 30)
      if (h.getUint32(0, true) !== 0x04034b50 || h.getUint16(6, true) & 1)
        invalid('Unreadable 3MF entry.')
      const start = item.pos + 30 + h.getUint16(26, true) + h.getUint16(28, true)
      if (
        start + item.packed > file.size ||
        (!partial && (item.size > limit || item.packed > limit + MiB))
      )
        invalid('Invalid or oversized slice summary.')
      const blob = file.slice(start, start + item.packed)
      if (item.method === 0) {
        if (item.size !== item.packed) invalid('Invalid 3MF entry size.')
        return partial ? textGcode(blob) : blob.text()
      }
      if (item.method !== 8) invalid('Unsupported 3MF compression. Export plain G-code.')
      const data = await unpack(
        blob,
        'deflate-raw',
        Math.min(item.size, partial ? MiB : limit),
        partial,
      )
      const text = decode(data)
      return partial ? parse(item.size > MiB ? text.slice(0, text.lastIndexOf('\n')) : text) : text
    }
    if (modelsOnly) {
      if ([...models.values()].reduce((sum,item)=>sum+item.size,0)>24*MiB || models.size>256)
        invalid('This project exceeds the model limit. Export fewer parts at once.')
      return { names: [...models.keys()], read: name => extract(models.get(name), false) }
    }
    if (config) {
      const xml = await extract(config, false)
      if (/<!DOCTYPE|<!ENTITY/i.test(xml)) invalid('Unsupported 3MF metadata.')
      const doc = new DOMParser().parseFromString(xml, 'application/xml')
      const plates = [...doc.querySelectorAll('plate')]
      if (plates.length > 100) invalid('Export fewer plates at a time.')
      const parsed = plates.map((plate, i) => {
        const data = new Map(
          [...plate.querySelectorAll('metadata')].map((m) => [
            m.getAttribute('key'),
            m.getAttribute('value'),
          ]),
        )
        const filaments = [...plate.querySelectorAll('filament')]
        const grams =
          positive(data.get('weight')) ||
          sum(filaments.map((f) => positive(f.getAttribute('used_g'))))
        const time = seconds(data.get('prediction') || '')
        const material = [...new Set(filaments.map((f) => f.getAttribute('type')).filter(Boolean))]
          .join(', ')
          .slice(0, 50)
        return { index: positive(data.get('index')) || i + 1, grams, time, material }
      })
      if (
        parsed.length &&
        parsed.every((a) => a.time && a.grams) &&
        parsed.length >= entries.length
      )
        return parsed
      if (parsed.some((a) => a.time || a.grams) && !entries.length) return parsed
    }
    if (!entries.length)
      invalid(
        'This 3MF has no slice estimates. Slice it first, then export a sliced plate or G-code.',
      )
    if (entries.length > 30) invalid('Export fewer plates at a time.')
    const results = []
    for (const item of entries) {
      const estimates = await extract(item, true)
      results.push({
        ...estimates,
        index: Number(item.name.match(/plate_(\d+)/)?.[1]) || results.length + 1,
      })
    }
    return results
  }
  async function load(file) {
    if (!file.size) invalid('Empty file. Choose a sliced print.')
    if (!/\.(?:gcode|gco|g|bgcode|3mf)$/i.test(file.name))
      invalid('Slice your model first. Choose a G-code, BGCODE or sliced 3MF file.')
    const sig = decode(await file.slice(0, 4).arrayBuffer())
    let plates
    if (sig === 'GCDE') plates = [await bgcode(file)]
    else if (sig.startsWith('PK') || /\.3mf$/i.test(file.name)) plates = await archive(file)
    else plates = [await textGcode(file)]
    if (!plates.some((p) => p.time || p.grams || p.volume || p.length))
      invalid(
        'No print time or filament estimate found. Export sliced G-code with its summary included.',
      )
    return plates
  }
  return { load, parse, seconds, models: file => archive(file, true) }
})()
if (typeof module !== 'undefined') module.exports = slicer
