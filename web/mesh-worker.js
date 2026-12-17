// SPDX-License-Identifier: MPL-2.0
'use strict'
const { SaxesParser } = require('saxes')
const meshConverter = require('./mesh')
const slicer = require('./slicer')

// Web Workers have no DOMParser. Retain elements and attributes only.
// Ignore text and never load external references or expand custom entities.
class Element {
  constructor(tag) {
    this.localName = tag.local
    this.attrs = tag.attributes
    this.children = []
  }
  get attributes() { return Object.values(this.attrs).map(a => ({localName: a.local, value: a.value})) }
  get childElementCount() { return this.children.length }
  hasAttribute(key) { return Object.hasOwn(this.attrs, key) }
  getAttribute(key) { return this.attrs[key]?.value ?? null }
}
function parseXML(text) {
  const parser = new SaxesParser({ xmlns: true })
  const stack = []
  let root
  parser.on('opentag', tag => {
    if (stack.length > 128) throw new RangeError('Model XML nesting is too deep.')
    const node = new Element(tag)
    if (stack.length) stack.at(-1).children.push(node)
    else root = node
    stack.push(node)
  })
  parser.on('closetag', () => stack.pop())
  parser.on('error', () => { throw new RangeError('Could not read model XML.') })
  parser.write(text).close()
  return root
}
const engine = meshConverter(slicer, parseXML)
let parts
self.onmessage = async ({data: {id, file, index}}) => {
  try {
    if (file) parts = await engine.load(file)
    const result = engine.convert(parts, index)
    const names = file && parts.map(p => p.name.slice(0, 100))
    self.postMessage({ id, names, ...result }, result.bytes ? [result.bytes] : [])
  } catch (error) {
    self.postMessage({ id, status: engine.message(error) })
  }
}
