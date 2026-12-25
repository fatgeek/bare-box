// SPDX-License-Identifier: MPL-2.0
'use strict'
// This script is shared by the directory, the calculators and the file-based tools.
const toolMenu = (() => {
  const home = document.querySelector('#directory')
  const hosted = document.body.hasAttribute('data-site')
  const root = hosted ? '/' : home ? '' : '../index.html'
  const prefix = hosted ? '/' : home ? './' : '../'
  const url = (item) => item.path || (item.href.startsWith('#') ? root : prefix) + item.href
  const calculatorBundle = document.currentScript.dataset.calculator
  document.querySelector('[data-static-nav]')?.remove()
  const quote = document.querySelector('#quoteTemplate')
  if (quote) quote.replaceWith(quote.content)
  const find = (id) => toolCatalog.find((t) => t.id === id)
  const icon = (name) =>
    '<svg viewBox="0 0 24 24" aria-hidden="true" class="navGlyph">' + glyphs[name] + '</svg>'
  const miniature = (t) =>
    '<img class="miniature" alt="" width="54" height="54" decoding="async" src="' +
    prefix +
    'objects/' +
    (t.art || t.id) +
    '.webp">'
  const head = document.querySelector('.bar')
  const tabNames = { directory: 'All tools', favorites: 'Favorites', recent: 'Recent' }
  const isHome = (id) => Object.hasOwn(tabNames, id)
  const byId = (id) => document.getElementById(id)
  const search = byId('toolQuery')
  const tray = byId('toolCards')
  let active = '',
    queuedFiles = null,
    engine = false,
    loading = false
  const groups = [...new Set(toolCatalog.map((t) => t.group))]
  function read(name, fallback) {
    try {
      return localStorage.getItem('barebox.' + name) ?? fallback
    } catch {
      return fallback
    }
  }
  function store(name, value) {
    try {
      localStorage.setItem('barebox.' + name, value)
    } catch {}
  }
  function ids(name) {
    try {
      return [
        ...new Set(JSON.parse(read(name, '[]')).filter((id) => typeof id === 'string' && find(id))),
      ]
    } catch {
      return []
    }
  }
  let saved = ids('favorites'),
    recent = ids('recent'),
    compact = read('layout', 'grid') === 'list'
  function saveList(name, data) {
    store(name, JSON.stringify(data))
  }
  const pop = document.createElement('dialog')
  pop.className = 'drawer jumpbox'
  pop.setAttribute('aria-labelledby', 'jumpTitle')
  document.body.append(pop)
  function dialog(title, content, style = '') {
    pop.className = 'drawer jumpbox ' + style
    pop.innerHTML =
      '<div class="popTitle"><h2 id="jumpTitle">' +
      title +
      '</h2><button type="button" aria-label="Close">' +
      icon('x') +
      '</button></div>' +
      content
    pop.querySelector('.popTitle button').onclick = () => pop.close()
    if (!pop.open) pop.showModal()
    pop.scrollTop = 0
  }
  function info(title, content) {
    dialog(title, '<div class="reader">' + content + '</div>', 'infoBox')
  }
  pop.addEventListener('click', (ev) => {
    if (ev.target !== pop) return
    const rect = pop.getBoundingClientRect()
    if (
      ev.clientX < rect.left ||
      ev.clientX > rect.right ||
      ev.clientY < rect.top ||
      ev.clientY > rect.bottom
    )
      pop.close()
  })
  const lockup =
    '<a class="wordmark" href="' +
    root +
    '#directory" aria-label="Bare Box, all tools"><img width="250" height="56" src="' +
    prefix +
    'wordmark.svg" alt="Bare Box"></a>'
  const tabs =
    '<nav class="pages" aria-label="Site">' +
    ['directory', 'models', 'favorites', 'recent']
      .map((id) => {
        const path = id === 'models' ? prefix + 'models/library.html' : root + '#' + id
        const graphic =
          id === 'favorites' ? icon('bookmark') : id === 'recent' ? icon('history') : ''
        return (
          '<a data-page="' +
          id +
          '" href="' +
          path +
          '">' +
          graphic +
          (tabNames[id] || 'Models') +
          '</a>'
        )
      })
      .join('') +
    '</nav>'
  head.insertAdjacentHTML(
    'afterbegin',
    lockup +
      tabs +
      '<button class="switcher" aria-label="Switch tools" aria-haspopup="dialog">' +
      icon('search') +
      ' <span>Switch tool</span><kbd>/</kbd></button>',
  )
  head.insertAdjacentHTML('beforeend', '<div class="toolCommands"></div>')
  const commands = head.querySelector('.toolCommands')
  commands.innerHTML =
    '<button class="saveOpen" aria-label="Add to favorites">' + icon('bookmark') + '</button>'
  if (home) {
    commands.insertAdjacentHTML(
      'beforeend',
      '<button class="viewChoice" id="listView" aria-label="Compact view">' +
        icon('list') +
        '</button><button class="viewChoice" id="gridView" aria-label="Detailed view">' +
        icon('layout-grid') +
        '</button><button id="pickJob" aria-label="Price a file" title="Price a sliced file">' +
        icon('folder-open') +
        '<span>Price a file</span></button><input type="file" id="masterImport" hidden accept=".gcode,.gco,.g,.bgcode,.3mf" aria-label="Choose a sliced print file">',
    )
  }
  const saveOpen = head.querySelector('.saveOpen')
  const switcher = head.querySelector('.switcher')
  const cards = new Map()
  function styleSave(btn, id) {
    const on = saved.includes(id)
    btn.setAttribute('aria-pressed', String(on))
    btn.setAttribute(
      'aria-label',
      (on ? 'Remove ' : 'Save ') + find(id).name + (on ? ' from favorites' : ' to favorites'),
    )
    btn.title = on ? 'Remove from favorites' : 'Add to favorites'
  }
  function toggleSave(id) {
    if (saved.includes(id)) saved = saved.filter((i) => i !== id)
    else saved.push(id)
    saveList('favorites', saved)
    if (find(active)) styleSave(saveOpen, active)
    if (home && active === 'favorites') filter()
    else if (cards.has(id)) styleSave(cards.get(id).btn, id)
  }
  function matches(item, phrase) {
    const all = [item.group, item.name, item.keywords, item.description, item.id, item.href]
      .join(' ')
      .toLowerCase()
    return phrase
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .every((part) => all.includes(part))
  }
  function results(query, mode = 'directory') {
    const list =
      mode === 'recent' ? recent.map(find) : mode === 'favorites' ? saved.map(find) : toolCatalog
    return list.filter(
      (t) => (t.id !== 'kumiko' || mode !== 'directory' || query.trim()) && matches(t, query),
    )
  }
  function markCurrent(id) {
    for (const a of head.querySelectorAll('[data-page]')) {
      if (id === a.dataset.page) a.setAttribute('aria-current', 'page')
      else a.removeAttribute('aria-current')
    }
    head.dataset.active = id
    const tool = find(id)
    saveOpen.hidden = !tool
    if (tool) styleSave(saveOpen, id)
    switcher.hidden = !tool
    head.classList.toggle('hasTool', !!tool)
    if (home) {
      byId('pickJob').hidden = !!tool
      if (tool) byId('gridView').hidden = byId('listView').hidden = true
    }
  }
  const figures = [
    '<path d="M4 26V13Q4 11 6 11H10Q12 11 12 13V26M13 26V6Q13 4 15 4H19Q21 4 21 6V26M22 26V17Q22 15 24 15H28Q30 15 30 17V26M2 27H32"/>',
    '<ellipse cx="17" cy="16" rx="13" ry="12"/><ellipse cx="17" cy="16" rx="9" ry="8"/><ellipse cx="17" cy="16" rx="4.5" ry="4"/><path d="M17 28H32" />',
    '<path d="M3 24L12 6H24L15 24zM11 24L20 6M24 6l7 18H19M22 18H28M3 27H31"/>',
  ]
  const groupsHtml = groups.map(
    (name, i) =>
      '<section class="family"><h2><svg viewBox="0 0 34 32" aria-hidden="true">' +
      (figures[i] || figures[0]) +
      '</svg>' +
      name +
      '</h2><div class="entries"></div></section>',
  )
  const sections = []
  let cursor = -1
  function buildHome() {
    tray.innerHTML = groupsHtml.join('') + '<section class="selections entries" hidden></section>'
    sections.push(...tray.querySelectorAll('.family'))
    for (const t of toolCatalog) {
      const card = document.createElement('article')
      card.className = 'toolCard'
      card.dataset.tool = t.id
      card.innerHTML =
        '<a href="' +
        url(t) +
        '">' +
        miniature(t) +
        '<div class="toolLabel"><h3>' +
        t.name +
        '</h3><p>' +
        t.description +
        '</p></div></a><button class="collect">' +
        icon('bookmark') +
        '</button>'
      const btn = card.querySelector('button')
      btn.onclick = () => {
        toggleSave(t.id)
        if (!card.isConnected || card.hidden)
          (
            tray.querySelector('.toolCard:not([hidden]) button') ||
            home.querySelector('#noTools button')
          ).focus()
      }
      cards.set(t.id, {
        card,
        btn,
        group: sections[groups.indexOf(t.group)].querySelector('.entries'),
      })
    }
    home.querySelector('.find label').innerHTML = icon('search')
    const clear = home.querySelector('.find button')
    for (const link of head.querySelectorAll('a[href^="#"]')) {
      link.addEventListener('click', () => {
        if (link.hash === '#' + active && isHome(active)) {
          search.value = ''
          filter()
          window.scrollTo(0, 0)
        }
      })
    }
    clear.innerHTML = icon('x')
    clear.onclick = () => {
      search.value = ''
      filter()
      search.focus()
    }
    search.oninput = filter
    search.onkeydown = (e) => {
      if (e.isComposing) return
      if (e.key === 'Escape') {
        if (search.value) {
          e.preventDefault()
          clear.click()
        } else search.blur()
        return
      }
      const items = [...tray.querySelectorAll('article:not([hidden]) a')]
      if (!items.length) return
      if (e.key === 'Enter') {
        e.preventDefault()
        items[Math.max(cursor, 0)]?.click()
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        cursor =
          cursor < 0
            ? e.key === 'ArrowDown'
              ? 0
              : items.length - 1
            : (cursor + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
        items.forEach((item, i) => item.closest('article').classList.toggle('chosen', cursor === i))
        items[cursor].scrollIntoView({ block: 'nearest' })
        home.querySelector('.matchStatus').textContent =
          items[cursor].querySelector('h3').textContent
      }
    }
    search.onblur = () => {
      cursor = -1
      for (const c of tray.querySelectorAll('.chosen')) c.classList.remove('chosen')
    }
    for (const key of ['listView', 'gridView']) {
      const btn = byId(key)
      btn.title = btn.getAttribute('aria-label')
      btn.onclick = () => {
        compact = key === 'listView'
        store('layout', compact ? 'list' : 'grid')
        filter()
        byId(compact ? 'gridView' : 'listView').focus({ preventScroll: true })
      }
    }
    home.querySelector('#noTools button').onclick = () => {
      if (search.value) {
        clear.click()
        return
      }
      location.hash = 'directory'
    }
    home.querySelector('.bookHead button').onclick = () => {
      recent = []
      saveList('recent', recent)
      filter()
      search.focus()
    }
  }
  function filter() {
    if (!home || !home.isConnected || !isHome(active)) return
    cursor = -1
    const query = search.value.trim(),
      found = results(query, active),
      grouped = active === 'directory' && !query
    const stream = tray.querySelector('.selections')
    const visible = new Set(found.map((i) => i.id))
    tray.classList.toggle('compact', compact)
    tray.classList.toggle('byTime', !grouped)
    byId('listView').hidden = compact
    byId('gridView').hidden = !compact
    home.querySelector('.find button').hidden = !search.value
    home.querySelector('.find kbd').hidden = !!search.value
    home.querySelector('.matchStatus').textContent = query
      ? found.length + ' matching ' + (found.length === 1 ? 'tool' : 'tools')
      : ''
    for (const [id, t] of cards) {
      styleSave(t.btn, id)
      t.card.classList.remove('chosen')
      t.card.hidden = !visible.has(id)
      if (grouped && visible.has(id)) t.group.append(t.card)
      else if (t.card.hidden) t.card.remove()
    }
    if (!grouped) for (const t of found) stream.append(cards.get(t.id).card)
    sections.forEach((section) => (section.hidden = !grouped))
    stream.hidden = grouped
    const empty = home.querySelector('#noTools')
    empty.hidden = !!found.length
    empty.querySelector('h2').textContent = query
      ? 'No matching tools'
      : active === 'recent'
        ? 'No recent tools'
        : 'No favorites yet'
    empty.querySelector('p').textContent = query
      ? 'Try another task, material or file type.'
      : active === 'recent'
        ? 'Tools you open will appear here, most recent first.'
        : 'Select the bookmark beside a tool to keep it here.'
    empty.querySelector('button').textContent = query ? 'Clear search' : 'Browse all tools'
    const caption = home.querySelector('.bookHead')
    caption.hidden = grouped || !found.length
    caption.querySelector('span').textContent = query
      ? found.length === 1
        ? '1 result'
        : found.length + ' results'
      : active === 'recent'
        ? 'Last opened'
        : 'Saved tools'
    caption.querySelector('button').hidden = active !== 'recent' || !!query
  }
  function quickSwitch() {
    dialog(
      'Switch tool',
      '<div class="find quick"><label for="jumpInput">' +
        icon('search') +
        '</label><input id="jumpInput" placeholder="Find a tool" type="search" aria-label="Find a tool" autocomplete="off"><kbd>Esc</kbd></div><nav class="toolnav" aria-label="All tools"></nav>',
      'jumpMenu',
    )
    const box = pop.querySelector('input'),
      nav = pop.querySelector('nav')
    let idx = -1
    const update = () => {
      const found = results(box.value, 'switch')
      idx = -1
      nav.innerHTML =
        found
          .map(
            (t) =>
              '<a data-page="' +
              t.id +
              '" href="' +
              url(t) +
              '" ' +
              (t.id === active ? 'aria-current="page"' : '') +
              '>' +
              miniature(t) +
              '<span>' +
              t.name +
              '</span><small>' +
              t.group +
              '</small></a>',
          )
          .join('') || '<p>No matching tools.</p>'
    }
    nav.onclick = (e) => {
      if (e.target.closest('a')) pop.close()
    }
    box.oninput = update
    box.onkeydown = (e) => {
      if (e.isComposing) return
      const links = [...nav.querySelectorAll('a')]
      if (e.key === 'Escape' && box.value) {
        e.preventDefault()
        box.value = ''
        update()
      }
      if (e.key === 'Enter') {
        e.preventDefault()
        links[Math.max(0, idx)]?.click()
      }
      if (links.length && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
        e.preventDefault()
        const d = e.key === 'ArrowUp' ? -1 : 1
        idx = idx < 0 ? (d < 0 ? links.length - 1 : 0) : (idx + d + links.length) % links.length
        links.forEach((a, i) => a.classList.toggle('pointed', idx === i))
        links[idx].scrollIntoView({ block: 'nearest' })
      }
    }
    update()
    box.focus()
  }
  switcher.onclick = quickSwitch
  saveOpen.onclick = () => toggleSave(active)
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.isComposing || e.altKey || document.querySelector('dialog[open]'))
      return
    const shortcut = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'
    if (!shortcut && (e.key !== '/' || e.target.matches('textarea,input,select,[contenteditable]')))
      return
    e.preventDefault()
    if (active === 'models') {
      window.scrollTo(0, 0)
      byId('modelQuery').focus()
      byId('modelQuery').select()
    } else if (isHome(active) && search) {
      window.scrollTo(0, 0)
      search.focus()
      search.select()
    } else quickSwitch()
  })
  byId('aboutSite').onclick = () =>
    info(
      'About Bare Box',
      '<img class="identity" src="' +
        prefix +
        'wordmark.svg" alt="Bare Box"><p>Bare Box is a growing collection of free, open-source 3D printing tools and original models.</p><p>Prepare files, compare materials, plan jobs, troubleshoot prints and work out costs in your browser. No account or printer connection required.</p><p>Press <kbd>/</kbd> to search. Use the arrow keys to move between results and Enter to open one.</p>',
    )
  byId('privacy').onclick = () =>
    info(
      'Privacy',
      byId('privacyText')?.innerHTML ||
        '<p>Files and calculations run in your browser. Recent tools and favorites are stored on this device. You can clear them in Recent or Favorites.</p><p>Your files stay local unless you explicitly send a model to a slicer service.</p>',
    )
  byId('openLicense').onclick = () =>
    info(
      'Licenses',
      '<p>Bare Box software is open source under the Mozilla Public License 2.0. The small downloadable models and guides are licensed under Creative Commons Attribution 4.0. The Kumiko design preview and Bare Box branding are reserved.</p><p><a download href="' +
        prefix +
        'licenses.txt">Download licensing details</a></p>',
    )
  function select(id) {
    if (!id) return
    if (pop.open) pop.close()
    const changed = active !== id
    active = id
    if (find(id) && changed) {
      recent = [id, ...ids('recent').filter((k) => k !== id)].slice(0, 12)
      saveList('recent', recent)
    }
    markCurrent(id)
    if (isHome(id) && home) {
      home.querySelector('#favorites').textContent =
        id === 'directory' ? '3D printing tools' : tabNames[id]
      document.title = (id === 'directory' ? '3D printing tools' : tabNames[id]) + ' — Bare Box'
      if (changed) {
        search.value = ''
        window.scrollTo(0, 0)
      }
      filter()
    }
    if (queuedFiles && engine) {
      const files = queuedFiles
      queuedFiles = null
      if (id === 'pricing') window.dispatchEvent(new CustomEvent('bare-import', { detail: files }))
    }
  }
  if (!home) {
    const id = byId('library')
      ? 'library'
      : toolCatalog.find((t) => t.path === location.pathname)?.id ||
        location.pathname
          .split('/')
          .pop()
          .replace(/\.html$/, '')
    select(id === 'library' ? 'models' : id)
    if (id === 'library') {
      const save = byId('saveBox')
      styleSave(save, 'kumiko')
      save.innerHTML = icon('bookmark')
      save.onclick = () => {
        toggleSave('kumiko')
        styleSave(save, 'kumiko')
      }
      byId('modelLabel').innerHTML = icon('search')
    }
  } else {
    buildHome()
    document.querySelector('.skip').onclick = (ev) => {
      ev.preventDefault()
      search.focus()
    }
    const input = byId('masterImport')
    byId('pickJob').onclick = () => input.click()
    function readSlice(files) {
      if (!files.length) return
      queuedFiles = [...files]
      if (active === 'pricing') {
        select('pricing')
      } else {
        location.hash = 'pricing'
      }
    }
    input.onchange = () => {
      readSlice(input.files)
      input.value = ''
    }
    document.addEventListener('dragover', (e) => {
      if (!isHome(active) || !e.dataTransfer?.types.includes('Files')) return
      e.preventDefault()
      home.classList.add('dropping')
    })
    document.addEventListener('dragleave', (e) => {
      if (!e.relatedTarget) home.classList.remove('dropping')
    })
    document.addEventListener('drop', (e) => {
      home.classList.remove('dropping')
      if (!isHome(active) || !e.dataTransfer?.files.length) return
      e.preventDefault()
      e.stopImmediatePropagation()
      readSlice(e.dataTransfer.files)
    })
    // Load only the directory on first visit. A host can supply a single bundled
    // calculator script. The checked-in files also work directly from disk.
    function startCalculators() {
      const sources = calculatorBundle
        ? [calculatorBundle]
        : [
            'cost',
            'app',
            'slicer',
            'import',
            'tools',
            'spool-weights',
            'spool-lookup',
            'spool-check',
            'finish-by',
            'purge-cost',
            'kit-planner',
            'gauge-mesh',
            'stl-actions',
            'fit-gauge',
            'scale',
          ].map((name) => prefix + name + '.js')
      return Promise.all(
        sources.map(
          (src) =>
            new Promise((resolve, reject) => {
              const script = document.createElement('script')
              // Fetch in parallel, execute in dependency order.
              script.async = false
              script.src = src
              script.onload = resolve
              script.onerror = reject
              document.head.append(script)
            }),
        ),
      )
    }
    function initRoute() {
      if (engine) return
      const hash = location.hash.slice(1).replace(/^(?:inputs|results)-/, '')
      const token =
        hash || toolCatalog.find((item) => item.path === location.pathname)?.id || 'directory'
      const dest =
        find(token)?.href.startsWith('#') || ['calculator', 'result'].includes(token)
          ? token
          : isHome(token)
            ? token
            : 'directory'
      const loadingTool = byId('loadingTool')
      if (isHome(dest)) {
        home.hidden = false
        loadingTool.hidden = true
        select(dest)
        window.scrollTo(0, 0)
        return
      }
      home.hidden = true
      loadingTool.hidden = false
      if (loading) return
      loading = true
      startCalculators().then(
        () => {
          engine = true
          loadingTool.hidden = true
          window.removeEventListener('hashchange', initRoute)
          window.dispatchEvent(new Event('bare-ready'))
        },
        () => {
          queuedFiles = null
          loadingTool.innerHTML =
            '<p>Could not load this tool. Check your connection.</p><button type="button">Reload</button> <a href="#directory">Back to tools</a>'
          loadingTool.querySelector('button').onclick = () => location.reload()
        },
      )
    }
    window.addEventListener('hashchange', initRoute)
    initRoute()
  }
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return
    saved = ids('favorites')
    recent = ids('recent')
    if (find(active)) {
      recent = [active, ...recent.filter((k) => k !== active)].slice(0, 12)
      saveList('recent', recent)
    }
    markCurrent(active)
    if (active === 'models') styleSave(byId('saveBox'), 'kumiko')
    filter()
  })
  return { select, info }
})()
