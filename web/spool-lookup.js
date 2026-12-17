// SPDX-License-Identifier: MPL-2.0
'use strict'

// Keep search local. Changing a previous selection must never leave its tare in the calculation.
function setupSpoolLookup(onChange) {
  const search = $('spoolSearch')
  const list = $('spoolMatches')
  const info = $('spoolInfo')
  const tare = $('tare')
  let active = -1
  let selected = null
  let results = []

  const normalize = (text) =>
    text
      .toLowerCase()
      .replace(/plus/g, '+')
      .replace(/[^a-z0-9+]/g, '')
  const label = (item) => item.brand + ' · ' + item.model

  function close() {
    list.hidden = true
    search.setAttribute('aria-expanded', 'false')
    search.removeAttribute('aria-activedescendant')
    active = -1
  }

  function reset() {
    selected = null
    search.value = ''
    info.hidden = true
    info.replaceChildren()
    close()
  }

  function use(item) {
    reset()
    selected = item
    tare.value = item ? item.grams : ''
    if (item) {
      search.value = item.brand
      search.setSelectionRange(0, 0)
      info.hidden = false
      info.append(`${item.model}. Estimated from `)
      item.sources.forEach(([name, grams, url, reported = grams], i) => {
        if (i) info.append(' and ')
        const a = document.createElement('a')
        a.textContent = `${name} (${reported} g)`
        a.href = url
        a.target = '_blank'
        a.rel = 'noopener noreferrer'
        info.append(a)
      })
      info.append('. ' + item.note)
    } else {
      tare.focus()
    }
    onChange()
  }

  function show() {
    const terms = selected ? [] : search.value.trim().split(/\s+/).map(normalize)
    results = spoolWeights.filter((item) => {
      const key = normalize(label(item) + ' ' + item.aliases)
      return terms.every((term) => key.includes(term))
    })
    $('matchCount').textContent = results.length
      ? `${results.length} spool options`
      : 'No matches. Enter an empty weight manually.'
    // The manual option is always available, even when the query has no matches.
    results.push(null)
    list.replaceChildren(
      ...results.map((item, i) => {
        const option = document.createElement('li')
        option.id = 'spool-option-' + i
        option.setAttribute('role', 'option')
        option.setAttribute('aria-selected', 'false')
        const description = document.createElement('span')
        const brand = document.createElement('strong')
        brand.textContent = item ? item.brand : 'Unknown manufacturer'
        description.append(brand, item ? item.model : 'Enter an empty weight manually')
        option.append(description)
        if (item) {
          const weight = document.createElement('b')
          weight.textContent = item.grams + ' g'
          option.append(weight)
        }
        option.onclick = () => use(item)
        return option
      }),
    )
    active = -1
    search.removeAttribute('aria-activedescendant')
    list.hidden = false
    list.scrollTop = 0
    search.setAttribute('aria-expanded', 'true')
  }

  function highlight(index) {
    list.children[active]?.setAttribute('aria-selected', 'false')
    active = (index + results.length) % results.length
    const option = list.children[active]
    option.setAttribute('aria-selected', 'true')
    search.setAttribute('aria-activedescendant', option.id)
    option.scrollIntoView({ block: 'nearest' })
  }

  search.onfocus = () => {
    if (selected) search.select()
    show()
  }
  search.onclick = () => {
    if (selected) search.select()
    if (list.hidden) show()
  }
  search.oninput = () => {
    if (selected || tare.value) {
      selected = null
      tare.value = ''
      info.hidden = true
      info.replaceChildren()
      onChange()
    }
    show()
  }
  search.onkeydown = (event) => {
    if (event.isComposing) return
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (list.hidden) show()
      highlight(
        event.key === 'ArrowDown' ? active + 1 : active < 0 ? results.length - 1 : active - 1,
      )
    } else if (event.key === 'Enter' && !list.hidden) {
      event.preventDefault()
      if (active >= 0) use(results[active])
      else if (results.length <= 2) use(results[0])
      else highlight(0)
    }
  }
  // Keep keyboard focus in the combobox during a pointer selection.
  list.onmousedown = (event) => event.preventDefault()
  search.onblur = close
  $('manualSpool').onclick = () => use(null)
  return reset
}
