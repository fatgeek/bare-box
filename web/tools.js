// SPDX-License-Identifier: MPL-2.0
'use strict'
// All job state lives in the open tab. Only explicitly saved preferences persist.
const tools = (() => {
  const entries = new Map()
  const directoryTitle = '3D printing tools — Bare Box',
    pricingHelp = $('help').onclick
  let current = ''
  const directory = $('directory')
  const pricingPanel = $('quotePage')
  const mobileQuote = document.querySelector('a.mobile')
  const workbench = $('workbench')
  // The portable edition uses fragments. A static host can also supply real
  // paths and page metadata, without losing unsaved work between calculators.
  const pages = window.bareRoutes
  function route() {
    const hash = location.hash.slice(1).replace(/^(?:inputs|results)-/, '')
    const path = pages && toolCatalog.find((item) => item.path === location.pathname)
    const alias = ['calculator', 'result'].includes(hash) ? 'pricing' : hash
    const isRoute = ['favorites', 'recent', 'directory', 'pricing'].includes(alias) || entries.has(alias)
    const key = isRoute ? alias : path?.id
    const known = toolCatalog.some((item) => item.href === '#' + key)
    const active = known ? entries.get(key) : undefined
    const id =
      active || (known && key === 'pricing') ? key : ['favorites','recent'].includes(key) ? key : 'directory'
    const home = ['directory','favorites','recent'].includes(id)
    const page = pages?.[home ? 'directory' : id]
    const legacy = id !== 'favorites' && (hash === 'directory' || hash === id)
    if (page && (location.pathname !== page.path || legacy)) {
      const anchor = hash === 'favorites' || hash === 'recent' || /^(?:#inputs-|#results-|#result$|#calculator$)/.test(location.hash)
      history.replaceState(null, '', page.path + location.search + (anchor ? location.hash : ''))
    }
    if (id === current) return
    const navigating = !!current
    current = id
    for (const node of [directory, pricingPanel, mobileQuote]) {
      if (node === directory ? home : id === 'pricing') {
        if (!node.isConnected) {
          if (node === mobileQuote) document.body.append(node)
          else workbench.before(node)
        }
        node.hidden = false
      } else {
        node.hidden = true
        parked.append(node)
      }
    }
    workbench.replaceChildren()
    if (active) workbench.append(active.el)
    $('help').hidden = home
    document.querySelector('.currency').hidden = !['pricing','kit-planner','purge-cost'].includes(id)
    document.body.classList.toggle('directoryOpen', home)
    workbench.hidden = !active
    document.body.classList.toggle('toolOpen', id !== 'pricing')
    const heading = $(home ? 'favorites' : id)
    for (const node of document.querySelectorAll('main h1, #favorites, #pricing, .toolHeading > h2')) {
      const tag = node === heading ? 'h1' : 'h2'
      if (node.localName === tag) continue
      const replacement = document.createElement(tag)
      replacement.id = node.id
      replacement.textContent = node.textContent
      node.replaceWith(replacement)
    }
    if (page && !home) $(id).textContent = page.heading
    toolMenu.select(id)
    const skip = document.querySelector('.skip')
    skip.onclick = home
      ? (event) => {
          event.preventDefault()
          $('toolQuery').focus()
        }
      : null
    skip.href = home ? '#' + id : active ? '#inputs-' + key : '#calculator'
    skip.textContent = home
      ? 'Skip to tools'
      : active
        ? 'Skip to ' + active.title
        : 'Skip to calculator'
    document.title = id === 'recent' ? 'Recent tools — Bare Box' : home
      ? id === 'favorites'
        ? 'Favorites — Bare Box'
        : directoryTitle
      : (active ? active.title : '3D Print Pricing Calculator') + ' — Bare Box'
    if (page) {
      document.querySelectorAll('head [data-route]').forEach((node) => node.remove())
      document.head.insertAdjacentHTML('beforeend', page.head)
      if (!home || id === 'directory') document.title = page.title
      if ($('routeNotes')) {
        $('routeNotes').innerHTML = page.notes
        $('routeNotes').hidden = home
      }
      if (home && $('siteIntro')) {
        $('siteIntro').hidden = id !== 'directory'
        $('siteIntro').textContent = page.intro
      }
    }
    $('help').onclick = active ? () => modal(active.title, active.help) : pricingHelp
    if (active) {
      if (!active.ready) {
        active.setup(active.el, active.refresh)
        active.ready = true
      }
      active.refresh()
    }
    if (navigating) {
      const title = (home ? $('directory') : active?.el || $('quotePage')).querySelector('h1')
      title.tabIndex = -1
      title.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
  }
  window.addEventListener('bare-ready', () => {
    window.addEventListener('hashchange', route)
    route()
  }, {once:true})
  if (pages) {
    window.addEventListener('popstate', route)
    const paths = new Set(Object.values(pages).map((page) => page.path))
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a')
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.altKey || e.ctrlKey || e.shiftKey ||
          a.target || a.hasAttribute('download') || a.origin !== location.origin ||
          !paths.has(a.pathname) || a.getAttribute('href').startsWith('#')) return
      e.preventDefault()
      history.pushState(null, '', a.pathname + (a.search || location.search) + a.hash)
      route()
    })
  }
  // Refresh after Pricing's document input listener updates the shared formatter.
  document.addEventListener('input', (e) => {
    if (e.target === $('currency')) entries.get(current)?.refresh()
  })
  function register({ id, title, subtitle, help, inputs, setup = () => {}, calculate }) {
    const el = document.createElement('div')
    el.className = 'tool'
    el.innerHTML = `<div class="toolHeading"><h2 id="${id}">${title}</h2><p>${subtitle}</p><a class="jump" href="#results-${id}">View results ↓</a></div>
      <div class="workspace"><div class="panel toolInputs" id="inputs-${id}">${inputs}</div>
      <aside id="results-${id}" tabindex="-1" class="panel readout" aria-label="${title} results"><div class="answer" aria-live="polite"></div>
      <div class="extras"></div></aside></div>`
    const answer = el.querySelector('.answer'),
      extra = el.querySelector('.extras')
    function refresh() {
      for (const node of el.querySelectorAll('[aria-invalid]')) node.removeAttribute('aria-invalid')
      extra.hidden = true
      try {
        const output = calculate(el)
        answer.innerHTML = output
        extra.hidden = !extra.childElementCount
      } catch (e) {
        if (!(e instanceof RangeError)) throw e
        answer.innerHTML = '<p class="negative"></p>'
        answer.firstChild.textContent = e.message
      }
    }
    el.addEventListener('input', refresh)
    entries.set(id, { el, title, help, setup, refresh })
  }
  // Inputs below receive only fixed markup and numeric defaults.
  function field(id, label, value, unit = '', mode = 'decimal') {
    return `<div class="field"><label id="${id}-label" for="${id}">${label}</label><div class="control"><input id="${id}" ${unit ? `aria-labelledby="${id}-label ${id}-unit"` : ''} value="${value}" inputmode="${mode}" autocomplete="off">${unit ? '<span id="' + id + '-unit">' + unit + '</span>' : ''}</div></div>`
  }
  // Associate each repeated control with its stable, visible row heading.
  function labelRow(row) {
    const heading = row.querySelector('h3')
    heading.id = row.dataset.code + '-heading'
    row.setAttribute('role', 'group')
    row.setAttribute('aria-labelledby', heading.id)
    row.querySelector('button').setAttribute('aria-label', 'Remove ' + heading.textContent)
    for (const input of row.querySelectorAll('input')) {
      const field = input.getAttribute('aria-labelledby') || input.id + '-label'
      input.setAttribute('aria-labelledby', heading.id + ' ' + field)
    }
  }
  function fail(id, message) {
    $(id).setAttribute('aria-invalid', 'true')
    throw new RangeError(message)
  }
  function num(id, min = 0, max = 100000, places = 2) {
    const raw = read(id),
      x = Number(raw)
    if (
      !/^(?:[0-9]+[.]?[0-9]*|[.][0-9]+)$/.test(raw) ||
      x < min ||
      x > max ||
      Number(x.toFixed(places)) !== x
    ) {
      const name = $(id).labels[0]?.textContent || 'Value'
      fail(
        id,
        name +
          ' needs ' +
          (places ? 'a number' : 'a whole number') +
          ' from ' +
          min +
          ' to ' +
          max +
          (places ? ' with up to ' + places + ' decimals.' : '.'),
      )
    }
    return x
  }
  const count = (id, min = 1, max = 10000) => num(id, min, max, 0)
  const fmt = (n) => n.toLocaleString('en-US', { maximumFractionDigits: 3 })
  const safe = (text) =>
    String(text)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
  const lines = (rows) =>
    '<dl>' +
    rows.map(([key, val]) => `<div><dt>${key}</dt><dd>${val}</dd></div>`).join('') +
    '</dl>'
  const headline = (label, value, style = '') =>
    `<p class="muted">${label}</p><div class="bigValue ${style}">${value}</div>`
  function download(blob, name) {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = name
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }
  return { download, register, field, labelRow, fail, num, count, fmt, safe, lines, headline }
})()
