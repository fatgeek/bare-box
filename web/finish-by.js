// SPDX-License-Identifier: MPL-2.0
'use strict'
;(() => {
  const { register, field, count, fail, headline, lines } = tools
  const minute = 60000
  const when = (date) =>
    date.toLocaleString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  function localISO(date) {
    return new Date(date.getTime() - date.getTimezoneOffset() * minute).toISOString().slice(0, 16)
  }
  function dateField(id, label, type, value) {
    return `<div class="field"><label for="${id}">${label}</label><div class="control"><input type="${type}" id="${id}" value="${value}"></div></div>`
  }
  const deadline = new Date()
  deadline.setDate(deadline.getDate() + 3)
  deadline.setHours(17, 0, 0, 0)
  // Work from the last possible launch back to the first. A plate may finish
  // outside staffed hours, but the whole changeover must fit before launch.
  function schedule(plates, printers, run, swap, due, open, close) {
    const waves = Math.ceil(plates / printers)
    let cursor = due.getTime()
    const list = []
    for (let i = waves; i > 0; i--) {
      let start = new Date(cursor - run * minute)
      const prep = i === 1 ? 0 : swap
      if (open !== null) {
        const low = open + prep
        const time = start.getHours() * 60 + start.getMinutes()
        if (time < low) {
          start.setDate(start.getDate() - 1)
          start.setHours(0, close, 0, 0)
        } else if (time > close) start.setHours(0, close, 0, 0)
      }
      const finish = new Date(start.getTime() + run * minute)
      if (finish.getTime() > cursor || !Number.isFinite(+start))
        throw new RangeError('Check the date and shift around the clock change.')
      list.push({ start, finish, number: Math.min(printers, plates - (i - 1) * printers) })
      cursor = start.getTime() - prep * minute
    }
    return list.reverse()
  }
  register({
    id: 'finish-by',
    title: '3D print deadline planner',
    subtitle: 'Finish By works backward from your deadline using your slicer’s time per plate.',
    help: '<p>All printers start together. Every plate, including a partial one, uses the full run time. Changeover is the total time to clear and reload the group. The first launch assumes printers are ready. Spare plates reserve extra capacity for failed prints and are included in the schedule and CSV.</p><p>Limit starts and swaps to the hours you are available. Prints may finish outside those hours. The deadline is for printing only. Subtract packing and delivery time first. All times are local.</p>',
    inputs: `<section><div class="heading row"><h2>Production run</h2><button class="quiet" id="useTiming">Use pricing details</button></div>
    <div class="fields">${field('partsNeeded', 'Items needed', 36, '', 'numeric')}${field('plateSize', 'Items per plate', 6, '', 'numeric')}
    ${field('runH', 'Hours per plate', 5, 'hr', 'numeric')}${field('runM', 'Extra minutes', 30, 'min', 'numeric')}
    ${field('printers', 'Identical printers', 2, '', 'numeric')}${field('changeover', 'Changeover', 15, 'min', 'numeric')}
    ${field('sparePlates', 'Spare plates', 0, '', 'numeric')}</div>
    <p class="note">Printers start together. Allow time to change all plates between runs. Add spare plates to include reprint time in the schedule and CSV.</p></section>
    <section><h2 class="heading">Your availability</h2>${dateField('due', 'Printing deadline · local time', 'datetime-local', localISO(deadline))}
    <div class="inline"><label class="check"><input type="checkbox" id="shifts" checked> Limit starts and swaps to these hours</label></div>
    <div class="fields" id="shiftTimes">${dateField('shiftStart', 'Available from', 'time', '08:00')}${dateField('shiftEnd', 'Until', 'time', '21:00')}</div>
    <p class="note">Prints can finish overnight. A partial plate takes the same time as a full one.</p></section>
    <a class="startLink" href="#results-finish-by"><span>Latest start</span> <strong></strong> ↓</a>`,
    setup(el, refresh) {
      $('useTiming').onclick = () => {
        $('partsNeeded').value = read('quantity')
        $('plateSize').value = batch ? read('quantity') : 1
        $('runH').value = read('hours')
        $('runM').value = read('minutes')
        refresh()
      }
    },
    calculate(el) {
      $('shiftTimes').hidden = !$('shifts').checked
      const shortcut = el.querySelector('.startLink')
      shortcut.hidden = true
      const spares = count('sparePlates', 0, 100),
        plates = Math.ceil(count('partsNeeded') / count('plateSize')) + spares,
        printers = count('printers', 1, 100)
      const run = count('runH', 0, 10000) * 60 + count('runM', 0, 59),
        swap = count('changeover', 0, 1440)
      if (!run) fail('runH', 'Enter the printing time for one plate.')
      const due = new Date($('due').value)
      if (!Number.isFinite(+due) || due.getFullYear() < 2000 || due.getFullYear() > 2200)
        fail('due', 'Choose a complete deadline between 2000 and 2200.')
      const limited = $('shifts').checked
      const open = limited ? $('shiftStart').valueAsNumber / minute : null,
        close = limited ? $('shiftEnd').valueAsNumber / minute : null
      if (limited && (!(close > open) || close - open < swap))
        fail('shiftEnd', 'Use a same-day window long enough for the changeover.')
      const plan = (n) => schedule(n, printers, run, swap, due, open, close)
      const runs = plan(plates),
        start = runs[0].start,
        late = +start < Date.now()
      shortcut.querySelector('strong').textContent = when(start)
      shortcut.querySelector('span').textContent = late ? 'Start passed' : 'Latest start'
      shortcut.hidden = false
      const extra = el.querySelector('.extras')
      extra.innerHTML = `<button class="compact" id="downloadPlan">Download schedule (.csv)</button>`
      $('downloadPlan').onclick = () => {
        const csv = [
          'Run,Plates,Start (local),Finish (local)',
          ...runs.map((r, i) => [i + 1, r.number, localISO(r.start), localISO(r.finish)].join(',')),
        ].join('\r\n')
        tools.download(new Blob([csv], { type: 'text/csv' }), 'bare-box-schedule.csv')
      }
      const row = (r, i) =>
        `<div class="run"><strong>Run ${i + 1} · ${r.number} plate${r.number === 1 ? '' : 's'}</strong><span>${when(r.start)} → ${when(r.finish)}</span></div>`
      const shown =
        runs.length <= 8
          ? runs.map(row).join('')
          : runs.slice(0, 4).map(row).join('') +
            '<p class="note">Full schedule in the CSV.</p>' +
            row(runs.at(-1), runs.length - 1)
      return (
        headline('Latest start', when(start), late ? 'negative' : 'positive') +
        (late
          ? '<p class="negative">The start time has passed. Allow more time or add capacity.</p>'
          : '') +
        lines([
          ['Total plates', plates],
          ['Printer runs', runs.length],
          ['Last plate finishes', when(runs.at(-1).finish)],
          spares
            ? ['Spare plates included', spares]
            : ['Start with one spare plate', when(plan(plates + 1)[0].start)],
        ]) +
        '<h2>Run schedule</h2>' +
        shown +
        '<p class="note">Times use your device’s local time zone. ' +
        (spares ? 'The schedule includes spare capacity.' : 'The spare plate is optional.') +
        '</p>'
      )
    },
  })
})()
