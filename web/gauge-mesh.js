// SPDX-License-Identifier: MPL-2.0
'use strict'
// Coordinates are millimetres. Shared edges use the same lattice on the face,
// the raised digits and the hole surrounds. No overlapping shells or booleans.
const gaugeMesh = (() => {
  const digits = {
    0: [7, 5, 5, 5, 7],
    1: [2, 6, 2, 2, 7],
    2: [7, 1, 7, 4, 7],
    3: [7, 1, 7, 1, 7],
    4: [5, 5, 7, 1, 1],
    5: [7, 4, 7, 1, 7],
    6: [7, 4, 7, 5, 7],
    7: [7, 1, 1, 1, 1],
    8: [7, 5, 7, 5, 7],
    9: [7, 5, 7, 1, 7],
    '.': [0, 0, 0, 0, 2],
  }
  function build(diameters, pitch, height) {
    const faces = []
    const quad = (a, b, c, d) => faces.push([a, b, c], [a, c, d])
    const at = (p, z) => [p[0], p[1], z]
    // Directed counterclockwise around solid material, with solid on the left.
    const wall = (a, b, z0 = 0, z1 = height) => quad(at(a, z0), at(b, z0), at(b, z1), at(a, z1))
    const top = (poly, z) => quad(...poly.map((p) => at(p, z)))
    const n = 64,
      band = 7,
      step = pitch / n,
      relief = 0.6
    for (let k = 0; k < diameters.length; k++) {
      const radius = diameters[k] / 2
      const point = (x, y) => [(k * n + x) * step, y]
      const boundary = []
      for (let i = 0; i < n; i++) boundary.push(point(i, band))
      for (let i = 0; i < n; i++) boundary.push(point(n, band + i * step))
      for (let i = n; i > 0; i--) boundary.push(point(i, band + pitch))
      for (let i = n; i > 0; i--) boundary.push(point(0, band + i * step))
      const [cx, cy] = point(n / 2, band + pitch / 2)
      const circle = boundary.map(([x, y]) => {
        const factor = radius / Math.hypot(x - cx, y - cy)
        return [cx + (x - cx) * factor, cy + (y - cy) * factor]
      })
      for (let i = 0; i < 4 * n; i++) {
        const j = (i + 1) % (4 * n)
        const edge = [boundary[i], boundary[j], circle[j], circle[i]]
        top(edge, height)
        top(edge.reverse(), 0)
        wall(circle[j], circle[i])
        const side = Math.floor(i / n)
        if (side === 2 || (side === 1 && k === diameters.length - 1) || (side === 3 && k === 0))
          wall(boundary[i], boundary[j])
      }
      const label = diameters[k].toFixed(2)
      const left = (n - (label.length * 4 - 1) * 2) / 2
      function raised(x, y) {
        const px = Math.floor((x - left) / 2)
        if (px < 0 || y < 1 || y > 5 || px % 4 === 3) return false
        return Boolean(digits[label[Math.floor(px / 4)]]?.[5 - y] & (4 >> px % 4))
      }
      for (let x = 0; x < n; x++)
        for (let y = 0; y < band; y++) {
          const cell = [point(x, y), point(x + 1, y), point(x + 1, y + 1), point(x, y + 1)]
          const high = raised(x, y)
          top(cell, high ? height + relief : height)
          top([...cell].reverse(), 0)
          if (!y) wall(cell[0], cell[1])
          if (!k && !x) wall(cell[3], cell[0])
          if (k === diameters.length - 1 && x === n - 1) wall(cell[1], cell[2])
          if (high) {
            const edges = [
              [x, y - 1],
              [x + 1, y],
              [x, y + 1],
              [x - 1, y],
            ]
            edges.forEach(([u, v], i) => {
              if (!raised(u, v)) wall(cell[i], cell[(i + 1) % 4], height, height + relief)
            })
          }
        }
    }
    return faces
  }
  function stl(diameters, pitch, height) {
    const faces = build(diameters, pitch, height)
    const bytes = new ArrayBuffer(84 + 50 * faces.length),
      view = new DataView(bytes)
    new Uint8Array(bytes).set(new TextEncoder().encode('Bare Box | Fit Gauge | mm'))
    view.setUint32(80, faces.length, true)
    let pos = 84
    for (const [a, b, c] of faces) {
      const [x, y, z] = b.map((v, i) => v - a[i]),
        [u, v, w] = c.map((v, i) => v - a[i])
      const normal = [y * w - z * v, z * u - x * w, x * v - y * u],
        mag = Math.hypot(...normal)
      if (!mag) throw new Error('Degenerate triangle')
      for (const value of [...normal.map((t) => t / mag), ...a, ...b, ...c]) {
        view.setFloat32(pos, value, true)
        pos += 4
      }
      pos += 2
    }
    return bytes
  }
  return { stl }
})()
if (typeof module !== 'undefined') module.exports = gaugeMesh
