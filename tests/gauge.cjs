// SPDX-License-Identifier: MPL-2.0
const assert = require('node:assert/strict')
const mesh = require('../web/gauge-mesh.js')
for (const [name, holes, pitch, height] of [
  ['minimum', [1, 1.01], 19.2, 1],
  ['normal', [6, 6.1, 6.2, 6.3, 6.4], 19.2, 3],
  ['digits', [1.23, 4.56, 7.89, 10.01, 12.34], 19.2, 2.4],
  ['maximum', Array.from({ length: 12 }, (_, i) => 32 + i), 47, 10],
]) {
  const bytes = Buffer.from(mesh.stl(holes, pitch, height))
  const edges = new Map(),
    vertices = new Set()
  const faces = bytes.readUInt32LE(80)
  const radii = holes.map(() => new Set())
  assert.equal(bytes.length, 84 + 50 * faces)
  for (let i = 0; i < faces; i++) {
    const points = [0, 1, 2].map((j) =>
      [0, 1, 2].map((k) => bytes.readFloatLE(96 + 50 * i + 12 * j + 4 * k)),
    )
    for (let j = 0; j < 3; j++) {
      const a = points[j].join(','),
        b = points[(j + 1) % 3].join(',')
      const [x, y, z] = points[j]
      const k = Math.floor(x / pitch)
      if (
        k < holes.length &&
        y > 7.0001 &&
        y < 7 + pitch - 0.0001 &&
        x - k * pitch > 0.0001 &&
        (k + 1) * pitch - x > 0.0001
      ) {
        const d = Math.hypot(x - (k + 0.5) * pitch, y - 7 - pitch / 2) * 2
        assert(Math.abs(d - holes[k]) < 0.0001)
        radii[k].add(x + ',' + y)
      }
      assert(z >= 0 && z <= height + 0.6001)
      vertices.add(a)
      assert.notEqual(a, b)
      assert(!edges.has(a + '|' + b))
      edges.set(a + '|' + b, b + '|' + a)
    }
  }
  for (const reverse of edges.values()) assert(edges.has(reverse))
  for (const r of radii) assert.equal(r.size, 256)
  assert.equal(vertices.size - edges.size / 2 + faces, 2 - 2 * holes.length)
  console.log(name, faces, 'triangles, closed oriented edges, hole counts and diameters passed')
}
