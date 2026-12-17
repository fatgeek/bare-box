// SPDX-License-Identifier: MPL-2.0
'use strict'
// One record per destination. Hash routes share the calculator page.
// File routes are relative to this folder and work without a server.
const toolCatalog = [
  {
    group: 'Planning',
    name: 'Print pricing',
    href: '#pricing',
    icon: 'calculator',
    description: 'Quote a print with material, machine time, labor and fees.',
    keywords: 'cost margin profit marketplace seller electricity calculator',
  },
  {
    group: 'Planning',
    name: 'Finish By',
    href: '#finish-by',
    icon: 'clock',
    description: 'Find the latest start time for a print deadline.',
    keywords: 'schedule overnight plates time',
  },
  {
    group: 'Planning',
    name: 'Kit Planner',
    href: '#kit-planner',
    icon: 'boxes',
    description: 'Count complete kits and see which parts to print next.',
    keywords: 'inventory batch parts quantities',
  },
  {
    group: 'Filament',
    name: 'Spool Check',
    href: '#spool-check',
    icon: 'disc-3',
    description: 'Weigh a spool to check if you have enough for a job.',
    keywords: 'remaining grams tare weight filament',
  },
  {
    group: 'Filament',
    name: 'Leftover filament',
    href: 'tools/leftover-filament.html',
    icon: 'cable',
    description: 'Find small prints that fit the last few grams on a spool.',
    keywords: 'scraps remnant finder models gcode',
  },
  {
    group: 'Filament',
    name: 'Purge Cost',
    href: '#purge-cost',
    icon: 'layers',
    description: 'Compare the cost of waste across multicolor prints.',
    keywords: 'flush tower swaps filament colour',
  },
  {
    group: 'Filament',
    name: 'PLA vs PETG',
    href: 'materials/pla-vs-petg.html',
    icon: 'columns-2',
    description: 'Compare heat resistance, toughness and ease of printing.',
    keywords: 'materials strength temperature',
  },
  {
    group: 'Models & hardware',
    name: '3MF to STL',
    href: 'tools/3mf-to-stl.html',
    icon: 'box',
    description: 'Extract meshes from a 3MF file and save them as STL.',
    keywords: 'convert converter model files',
  },
  {
    group: 'Models & hardware',
    name: 'Fit Gauge',
    href: '#fit-gauge',
    icon: 'ruler',
    description: 'Generate a test strip to dial in hole sizes for a peg.',
    keywords: 'tolerance clearance diameter stl gauge',
  },
  {
    group: 'Models & hardware',
    name: 'Heat-set inserts',
    href: 'reference/heat-set-inserts.html',
    icon: 'nut',
    description: 'Look up pilot hole sizes for threaded brass inserts.',
    keywords: 'screw hardware metric m3 m4 heatset',
  },
  {
    group: 'Troubleshooting',
    name: 'Fix stringing',
    href: 'troubleshooting/stringing.html',
    icon: 'between-vertical-start',
    description: 'Track down fine strands between parts with a step-by-step test.',
    keywords: 'oozing retraction drying temperature travel',
  },
].map((item) => ({
  ...item,
  id: item.href
    .split('/')
    .pop()
    .replace(/^#|\.html$/g, ''),
}))
