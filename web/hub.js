// SPDX-License-Identifier: MPL-2.0
'use strict'
const byId = (id) => document.getElementById(id)
function saveSTL(bytes, name) {
  const link = document.createElement('a')
  link.download = name + '.stl'
  link.href = URL.createObjectURL(new Blob([bytes], { type: 'model/stl' }))
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
