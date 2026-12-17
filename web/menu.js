// SPDX-License-Identifier: MPL-2.0
'use strict'
const toolMenu = (() => {
  const directory = document.querySelector('#directory')
  const hosted = document.body.hasAttribute('data-site')
  const prefix = hosted ? '/' : directory ? './' : '../'
  const root = hosted ? '/' : directory ? '' : '../index.html'
  const href = (item) => item.path || (item.href.startsWith('#') ? root : prefix) + item.href
  document.querySelector('[data-static-nav]')?.remove()
  // Keep the inactive calculator out of the directory's readable content.
  const quote = document.querySelector('#quoteTemplate')
  if (quote) quote.replaceWith(quote.content)
  const icon = (name) =>
    `<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true">${glyphs[name] || glyphs.box}</svg>`
  const home = directory && !hosted ? '#directory' : root
  const bar = document.querySelector('.bar')
  const panel = document.createElement('div')
  panel.className = 'sidebar'
  const brand = `<a class="wordmark" href="${home}"><img src="${prefix}mark.svg" width="30" height="32" alt="">Bare Box</a>`
  const groups = new Set(toolCatalog.map((item) => item.group))
  panel.innerHTML = `
    <div class="sideHead">${brand}<button class="navButton" aria-label="Close tools">${icon('x')}</button></div>
    <nav class="toolnav" aria-label="3D printing tools">
      <a href="${home}" data-page="directory">${icon('layout-grid')}All tools<span>${toolCatalog.length}</span></a>
      <a href="${root}#favorites" data-page="favorites">${icon('star')}Favorites<span></span></a>
      ${Array.from(
        groups,
        (group) =>
          `<div class="navGroup"><h2>${group}</h2>${toolCatalog
            .filter((item) => item.group === group)
            .map(
              (item) =>
                `<a href="${href(item)}" data-page="${item.id}">${icon(item.icon)}${item.name}</a>`,
            )
            .join('')}</div>`,
      ).join('')}
    </nav>
    <div class="navEmpty" hidden>No matching tools</div>`
  const drawer = document.createElement('dialog')
  drawer.className = 'drawer'
  drawer.setAttribute('aria-label', 'All tools')
  document.body.append(drawer)
  bar.insertAdjacentHTML(
    'afterbegin',
    `<div class="mobileHead"><button class="navButton" aria-label="Open tools" aria-haspopup="dialog">${icon('menu')}</button>${brand}</div>`,
  )
  const open = bar.querySelector('.navButton')
  const sideHead = panel.querySelector('.sideHead')
  const nav = panel.querySelector('nav')
  const searchBox = document.createElement('div')
  searchBox.className = 'toolSearch'
  searchBox.innerHTML = `<label for="toolQuery">${icon('search')}Search</label><input id="toolQuery" type="search" placeholder="Tools or tasks" aria-label="Search tools" autocomplete="off" spellcheck="false"><kbd>/</kbd><button aria-label="Clear search" hidden>${icon('x')}</button><span class="matchStatus" role="status"></span>`
  const search = searchBox.querySelector('input')
  const clear = searchBox.querySelector('button')
  const narrow = matchMedia('(max-width: 1079px)')
  let selected
  let favorites = new Set()
  let list = false
  function readPrefs() {
    try {
      const saved = JSON.parse(localStorage.getItem('barebox.favorites') || '[]')
      favorites = new Set(
        toolCatalog
          .filter((item) => Array.isArray(saved) && saved.includes(item.id))
          .map((item) => item.id),
      )
      list = localStorage.getItem('barebox.layout') === 'list'
    } catch {
      /* Private browsing can disable storage. */
    }
  }
  function save(key, value) {
    try {
      localStorage.setItem('barebox.' + key, value)
    } catch {
      /* Keep the in-memory choice. */
    }
  }
  readPrefs()
  const cards = document.querySelector('#toolCards')
  const rows = toolCatalog.map((item) => {
    const link = nav.querySelector(`[data-page="${item.id}"]`)
    const text = [
      item.name,
      item.group,
      item.description,
      item.keywords,
      item.id,
      item.href,
      item.href.startsWith('#') ? '' : item.id + '.html',
    ]
      .join(' ')
      .toLowerCase()
    if (!cards) return { link, text }
    // Enhance static directory cards when the host supplies them.
    const card = cards.querySelector('[data-tool="' + item.id + '"]') || document.createElement('article')
    if (!card.parentNode) {
      card.className = 'toolCard'
      card.innerHTML = `<a href="${href(item)}">
        <img loading="lazy" src="${item.thumbnail || prefix + 'art/' + (item.art || item.id) + '.webp'}" width="112" height="88" alt="">
        <div><h2>${item.name}</h2><p>${item.description}</p></div></a>`
      cards.append(card)
    }
    card.insertAdjacentHTML('beforeend',
      `<button aria-label="Favorite ${item.name}">${icon('star')}</button>`)
    const star = card.querySelector('button')
    star.onclick = () => {
      if (favorites.has(item.id)) favorites.delete(item.id)
      else favorites.add(item.id)
      save('favorites', JSON.stringify([...favorites]))
      filter()
      if (card.hidden)
        (
          cards.querySelector('article:not([hidden]) button') ||
          directory.querySelector('#noTools button')
        ).focus()
    }
    return { link, text, card, star, id: item.id }
  })
  const onHome = () => selected === 'directory' || selected === 'favorites'
  function filter() {
    const query = search.value.trim().toLowerCase()
    const terms = query.split(/\s+/)
    let matches = 0,
      visible = 0
    clear.hidden = !search.value
    searchBox.querySelector('kbd').hidden = !clear.hidden
    nav.querySelector('[data-page="favorites"] span').textContent = favorites.size || ''
    for (const { link, text, card, star, id } of rows) {
      link.hidden = !terms.every((term) => text.includes(term))
      if (!link.hidden) matches++
      if (!card) continue
      const favorite = favorites.has(id)
      card.hidden = link.hidden || (selected === 'favorites' && !favorite)
      if (!card.hidden) visible++
      star.setAttribute('aria-pressed', favorite)
      star.title = favorite ? 'Remove from favorites' : 'Add to favorites'
    }
    for (const group of nav.querySelectorAll('.navGroup'))
      group.hidden = !group.querySelector('a:not([hidden])')
    panel.querySelector('.navEmpty').hidden = matches > 0
    const total = onHome() && !drawer.open ? visible : matches
    searchBox.querySelector('.matchStatus').textContent = query
      ? total + (total === 1 ? ' tool' : ' tools')
      : ''
    if (!cards) return
    const empty = directory.querySelector('#noTools')
    empty.hidden = visible > 0
    empty.querySelector('h2').textContent = query ? 'No matching tools' : 'No favorites yet'
    empty.querySelector('p').textContent = query
      ? 'Try a shorter name or a different task.'
      : 'Select the star on a tool to keep it here.'
    cards.classList.toggle('listView', list)
    directory.querySelector('#gridView').setAttribute('aria-pressed', !list)
    directory.querySelector('#listView').setAttribute('aria-pressed', list)
  }
  if (directory) {
    for (const type of ['grid', 'list']) {
      const button = directory.querySelector('#' + type + 'View')
      button.innerHTML = icon(type === 'grid' ? 'layout-grid' : type)
      button.onclick = () => {
        list = type === 'list'
        save('layout', type)
        filter()
      }
    }
    directory.querySelector('#noTools button').onclick = () => {
      location.hash = 'directory'
      reset()
      search.focus()
    }
  }
  function reset() {
    search.value = ''
    filter()
  }
  function layout() {
    if (!narrow.matches) {
      drawer.close()
      document.querySelector('header').before(panel)
      bar.prepend(searchBox)
    } else {
      drawer.append(panel)
      if (onHome() && !drawer.open) directory.querySelector('.directoryTitle').after(searchBox)
      else sideHead.after(searchBox)
    }
    const current = nav.querySelector('[aria-current]')
    if (current && !narrow.matches && current.getBoundingClientRect().bottom > innerHeight)
      panel.scrollTop += current.getBoundingClientRect().bottom - innerHeight + 12
  }
  open.onclick = () => {
    reset()
    sideHead.after(searchBox)
    drawer.showModal()
    panel.scrollTop = 0
  }
  sideHead.querySelector('button').onclick = () => drawer.close()
  drawer.onclick = (e) => {
    if (e.target === drawer) drawer.close()
  }
  drawer.onclose = () => {
    reset()
    layout()
  }
  panel.onclick = (e) => {
    if (!e.target.closest('a')) return
    if (e.target.closest('a').hash === location.hash) window.scrollTo(0, 0)
    drawer.close()
    reset()
  }
  narrow.addEventListener('change', layout)
  search.oninput = () => {
    filter()
    panel.scrollTop = 0
  }
  clear.onclick = () => {
    reset()
    search.focus()
  }
  search.onkeydown = (e) => {
    if (e.key === 'Escape' && search.value) {
      e.preventDefault()
      clear.click()
    }
    if (e.key === 'Enter') {
      const first =
        onHome() && !drawer.open
          ? cards.querySelector('article:not([hidden]) a')
          : nav.querySelector('.navGroup:not([hidden]) a:not([hidden])')
      first?.click()
    }
  }
  document.addEventListener('keydown', (e) => {
    if (
      e.key !== '/' ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.target.matches('input,select,textarea,[contenteditable]') ||
      document.querySelector('dialog[open]:not(.drawer)')
    )
      return
    e.preventDefault()
    if (narrow.matches && !onHome() && !drawer.open) open.click()
    search.focus()
    search.select()
  })
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      readPrefs()
      reset()
    }
  })
  function select(id) {
    if (selected === id) return
    selected = id
    if (directory)
      directory.querySelector('#favorites').textContent =
        id === 'favorites' ? 'Favorites' : '3D printing tools'
    for (const link of nav.querySelectorAll('a')) {
      if (link.dataset.page === id) link.setAttribute('aria-current', 'page')
      else link.removeAttribute('aria-current')
    }
    drawer.close()
    reset()
    layout()
  }
  // Home navigation is usable while the calculator modules are still loading.
  if (directory) {
    if (hosted && location.pathname !== '/' && !location.hash) directory.hidden = true
    else if (!location.hash || location.hash === '#directory') select('directory')
    else if (location.hash === '#favorites') select('favorites')
    else directory.hidden = true
  } else
    select(
      location.pathname
        .split('/')
        .pop()
        .replace(/\.html$/, ''),
    )
  return { select }
})()
