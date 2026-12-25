// SPDX-License-Identifier: MPL-2.0
'use strict'
;(() => {
  const pick = $('sliceFile'),
    drop = $('sliceDrop'),
    status = $('sliceStatus')
  const nameOf = (file) =>
    file.name
      .replace(/(?:\.gcode)?\.(?:gcode|gco|g|bgcode|3mf)$/i, '')
      .replace(/[_\u0000-\u001f\u202a-\u202e\u2066-\u2069]+/g, ' ')
      .trim()
      .slice(0, 80) || '3D print'
  function timeText(time) {
    const secs = Math.ceil(time)
    return [Math.floor(secs / 3600) + 'h', Math.floor((secs % 3600) / 60) + 'm', (secs % 60) + 's']
      .filter((v) => v[0] !== '0')
      .join(' ')
  }
  const round = (n) => Math.round(n * 100) / 100
  function apply(file, info, manual = false) {
    const grams = round(info.grams),
      run = Math.ceil(info.time / 60)
    if (!(grams > 0 && grams <= 100000 && run > 0 && run <= 600059))
      throw new RangeError(
        'Use 0.01 to 100,000 g and a print time of 1 minute to 10,000 hours 59 minutes.',
      )
    const summary = [info.label, info.material, grams + ' g', timeText(info.time)]
      .filter(Boolean)
      .join(' · ')
    const note =
      summary +
      '. ' +
      (info.time % 60 ? 'Time rounded up. ' : '') +
      'Set Quantity to the number of finished items. Check your price per kg.'
    importJob({ name: nameOf(file), qty: 1, run, grams, note })
    if (manual) dialogs.close()
    if ($('transfer').getBoundingClientRect().top < 0)
      $('transfer').scrollIntoView({ block: 'start' })
  }
  function choose(file, plates) {
    const multi = plates.length > 1
    modal(
      multi ? 'Choose plates' : 'Complete the estimate',
      `
      <form id="sliceForm">
        <p id="sliceName"></p>
        <div class="field" id="plateChoice"><label for="platePick">Include in this quote</label><select id="platePick"></select></div>
        <p id="sliceDetails"></p>
        <div id="convertWeight" hidden>
          <div class="fields">
            <div class="field"><label for="sliceDensity">Density (g/cm³)</label><div class="control"><input inputmode="decimal" id="sliceDensity"></div></div>
            <div class="field"><label for="sliceDiameter">Diameter (mm)</label><div class="control"><input inputmode="decimal" id="sliceDiameter"></div></div>
          </div>
          <p>Check these values against your spool. Edit the estimated grams below if needed.</p>
        </div>
        <div class="fields">
          <div class="field wide"><label for="sliceMass">Total filament (g)</label><div class="control"><input inputmode="decimal" id="sliceMass"></div></div>
          <div class="field"><label for="sliceH">Hours</label><div class="control"><input inputmode="numeric" id="sliceH"></div></div>
          <div class="field"><label for="sliceM">Minutes</label><div class="control"><input inputmode="numeric" id="sliceM"></div></div>
        </div>
        <p class="negative" role="alert" id="sliceError"></p>
        <button class="primary">Use batch totals</button>
      </form>`,
    )
    $('sliceName').textContent = file.name
    $('plateChoice').hidden = !multi
    const list = $('platePick')
    const options = plates.map((p, i) => ({
      ...p,
      label: multi ? 'Plate ' + (p.index || i + 1) : 'File import',
    }))
    if (multi && plates.every((p) => p.grams && p.time)) {
      options.unshift({
        label: 'All ' + plates.length + ' plates',
        grams: plates.reduce((s, p) => s + p.grams, 0),
        time: plates.reduce((s, p) => s + p.time, 0),
      })
    }
    options.forEach((p, i) =>
      list.add(new Option(p.label + (p.material ? ' · ' + p.material : ''), String(i))),
    )
    let info
    function convert() {
      const diameter = Number(read('sliceDiameter')),
        rho = Number(read('sliceDensity'))
      const volume =
        info.volume ||
        (diameter > 0 && diameter <= 10 ? (info.length * Math.PI * (diameter / 2) ** 2) / 1000 : 0)
      $('sliceMass').value = rho > 0 && rho <= 30 && volume > 0 ? round(rho * volume) : ''
    }
    function display() {
      info = options[list.selectedIndex]
      const { time, grams, volume, length } = info,
        run = Math.ceil(time / 60)
      $('sliceError').textContent = ''
      const convertNeeded = !grams && (volume || length)
      $('convertWeight').hidden = !convertNeeded
      $('sliceDiameter').closest('.field').hidden = !!volume
      $('sliceDensity').value = info.density || 1.24
      $('sliceDiameter').value = info.diameter || 1.75
      $('sliceMass').value = grams ? round(grams) : ''
      $('sliceH').value = time ? Math.floor(run / 60) : ''
      $('sliceM').value = time ? run % 60 : ''
      if (convertNeeded) convert()
      const message = []
      if (time) message.push('Print time ' + timeText(time) + '.')
      else message.push('Enter the missing print time.')
      if (convertNeeded) {
        message.push(
          'The slicer reported ' +
            (volume ? round(volume) + ' cm³' : round(length) + ' mm') +
            ' of filament. Weight is estimated.',
        )
        if (!info.density) message.push('The default density is an example for PLA.')
      } else if (!grams) message.push('Enter the missing weight.')
      $('sliceDetails').textContent = message.join(' ')
    }
    list.onchange = display
    $('sliceDensity').oninput = $('sliceDiameter').oninput = convert
    display()
    $('sliceForm').onsubmit = (e) => {
      e.preventDefault()
      const grams = read('sliceMass'),
        hours = read('sliceH'),
        minutes = read('sliceM')
      if (
        pricing.validate('grams', grams) ||
        !+grams ||
        pricing.validate('hours', hours) ||
        pricing.validate('minutes', minutes) ||
        !(+hours || +minutes)
      ) {
        $('sliceError').textContent =
          'Enter positive grams and a print time. Use whole hours and 0 to 59 minutes.'
        return
      }
      const adjusted = +hours * 60 + Number(minutes)
      const time = adjusted === Math.ceil(info.time / 60) ? info.time : adjusted * 60
      apply(file, { ...info, grams: +grams, time }, true)
    }
  }
  let ticket = 0
  async function readFiles(files) {
    const request = ++ticket
    status.className = ''
    status.textContent = 'Reading slicer estimates…'
    try {
      if (files.length !== 1) throw new RangeError('Choose one file at a time.')
      const file = files[0],
        plates = await slicer.load(file)
      if (ticket !== request) return
      status.textContent = ''
      if ($('quotePage').hidden || dialogs.open) return
      const first = plates[0]
      if (plates.length === 1 && first.time && first.grams)
        apply(file, { ...first, label: 'File import' })
      else choose(file, plates)
    } catch (e) {
      if (request !== ticket) return
      status.className = 'negative'
      status.textContent =
        e instanceof RangeError && !/DataView|typed array|offset/i.test(e.message)
          ? e.message
          : 'Could not read this slice. Try a fresh G-code export.'
    }
  }
  window.addEventListener('bare-import', (e) => readFiles(e.detail))
  drop.onclick = () => pick.click()
  pick.onchange = () => {
    if (pick.files.length) readFiles([...pick.files])
    pick.value = ''
  }
  const dragging = (e) =>
    !$('quotePage').hidden && !dialogs.open && e.dataTransfer?.types.includes('Files')
  document.addEventListener('dragover', (e) => {
    if (!dragging(e)) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
    drop.classList.add('dragging')
  })
  document.addEventListener('dragleave', (e) => {
    if (!e.relatedTarget) drop.classList.remove('dragging')
  })
  document.addEventListener('drop', (e) => {
    drop.classList.remove('dragging')
    if (!e.dataTransfer?.types.includes('Files')) return
    e.preventDefault()
    if (dragging(e)) readFiles([...e.dataTransfer.files])
  })
})()
