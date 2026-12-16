'use strict'
;(() => {
  const { register, field, num, count, fail, headline, fmt, lines } = tools
  function geometry() {
    const nominal = Math.round(num('pin', 1, 30) * 100)
    const first = Math.round(num('offset', 0, 2) * 100)
    const step = Math.round(num('increment', 0.01, 1) * 100)
    const holes = count('holes', 2, 12)
    const height = num('thickness', 1, 10)
    const diameters = Array.from({ length: holes }, (_, i) => (nominal + first + i * step) / 100)
    const pitch = Math.max(19.2, Math.ceil(diameters.at(-1) + 4))
    return { nominal, diameters, pitch, height, length: pitch * holes }
  }
  function preview({ diameters, pitch, length }) {
    const holes = diameters
      .map((d, i) => {
        const x = (i + 0.5) * pitch
        return `<circle cx="${x}" cy="${pitch / 2}" r="${d / 2}" fill="#131518"/>
        <text x="${x}" y="${pitch + 4.8}" text-anchor="middle" fill="#061929">${d.toFixed(2)}</text>`
      })
      .join('')
    return `<div class="strip"><svg role="img" aria-label="Top view of the test strip, smallest hole on the left" viewBox="0 0 ${length} ${pitch + 7}" style="min-width:${diameters.length * 61}px">
      <rect width="${length}" height="${pitch + 7}" fill="var(--accent)"/>${holes}</svg></div>`
  }
  register({
    id: 'fit-gauge',
    title: 'Fit Gauge',
    subtitle: 'Print a labeled test strip to find the right hole size for a round peg.',
    help: '<p>Measure your peg and enter its diameter. Start at zero for a nominal match, or start wider. The step increases the full hole diameter. Divide by two for clearance on each side.</p><p>Slice in millimeters at 100% scale, flat with the labels facing up. Use the same material and settings as the final piece. Try the largest opening first. The raised numbers give the designed hole diameter in millimeters.</p>',
    inputs: `<section><h2 class="heading">Peg and holes</h2>
      <div class="fields">${field('pin', 'Peg diameter', 6, 'mm')}${field('holes', 'Number of holes', 5, '', 'numeric')}
      ${field('offset', 'First clearance', '0.00', 'mm')}${field('increment', 'Clearance step', '0.10', 'mm')}
      ${field('thickness', 'Strip thickness', 3, 'mm')}${field('bed', 'Usable bed width', 220, 'mm')}</div>
      <p class="note">Clearance is added to the full diameter. The first hole can match the peg exactly.</p>
      </section><section><h2>Test the fit</h2>
      <p class="note">Slice flat at 100% with the numbers facing up. Use the filament and settings for your final part. Start with the largest hole and work down.</p>
      <p class="note">Each raised label gives the designed diameter in millimeters. Actual fit varies by printer.</p></section>`,
    setup(el) {
      el.querySelector('.extras').innerHTML =
        '<button class="primary" id="downloadGauge">Download STL</button><p class="note">Generated in this browser. Import as millimeters.</p>'
      $('downloadGauge').onclick = () => {
        const { diameters, pitch, height, nominal } = geometry()
        const bytes = gaugeMesh.stl(diameters, pitch, height)
        tools.download(
          new Blob([bytes], { type: 'model/stl' }),
          'bare-box-fit-' + nominal / 100 + 'mm-' + diameters.length + '-holes.stl',
        )
      }
    },
    calculate() {
      const g = geometry(),
        { diameters, nominal, length, pitch, height } = g
      const bed = num('bed', 1, 2000)
      const rows = diameters
        .map(
          (d) =>
            `<tr><td>${d.toFixed(2)}</td><td>${(d - nominal / 100).toFixed(2)}</td><td>${((Math.round(d * 100) - nominal) / 200).toFixed(3)}</td></tr>`,
        )
        .join('')
      return (
        headline(
          'Hole diameters',
          diameters[0].toFixed(2) + ' – ' + diameters.at(-1).toFixed(2) + ' mm',
        ) +
        preview(g) +
        lines([
          ['Strip size', fmt(length) + ' × ' + fmt(pitch + 7) + ' mm'],
          ['Height with labels', fmt(height + 0.6) + ' mm'],
        ]) +
        (length > bed
          ? '<p class="negative">Longer than your usable bed width. Reduce the hole count or check a diagonal fit before printing.</p>'
          : '') +
        `<table class="diameters"><caption>Designed dimensions in mm</caption><thead><tr><th>Diameter</th><th>Clearance</th><th>Per side</th></tr></thead><tbody>${rows}</tbody></table>`
      )
    },
  })
})()
