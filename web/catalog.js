// SPDX-License-Identifier: MPL-2.0
'use strict'
const toolCatalog = [
  [
    'Planning & cost',
    'Print pricing',
    '#pricing',
    'Work out a selling price.',
    'quote job rate cost margin profit gcode sliced bgcode fees labor',
  ],
  [
    'Planning & cost',
    'Finish by',
    '#finish-by',
    'Find the latest start time.',
    'plan backward deadline calendar overnight schedule plates delivery time',
  ],
  [
    'Planning & cost',
    'Kit planner',
    '#kit-planner',
    'Count complete sets of parts.',
    'inventory batch quantity shortages kits components',
  ],
  [
    'Planning & cost',
    'Purge cost',
    '#purge-cost',
    'Compare purge costs per part.',
    'multicolor multicolour print waste flush swaps filament tower colour plates',
  ],
  [
    'Filament',
    'Spool check',
    '#spool-check',
    'See if a spool will last.',
    'enough tare grams brand weight remaining plastic roll',
  ],
  [
    'Filament',
    'Leftover filament',
    'tools/leftover-filament.html',
    'Find prints for a few grams.',
    'last few grams scraps remnant gcode remaining models sample stl',
  ],
  [
    'Filament',
    'PLA vs PETG',
    'materials/pla-vs-petg.html',
    'Choose a filament for a part.',
    'material heat strength temperature compare flexible',
  ],
  [
    'Filament',
    'Fix stringing',
    'troubleshooting/stringing.html',
    'Find the cause of stringing.',
    'diagnose wisps between parts ooze oozing retraction travel moisture test tower',
  ],
  [
    'Models & fit',
    '3MF to STL',
    'tools/3mf-to-stl.html',
    'Save one part as an STL.',
    'extract mesh 3mf project convert converter export separate split files parts',
  ],
  [
    'Models & fit',
    'Scale calculator',
    '#scale',
    'Resize a model by dimension.',
    'convert units mm in inch inches cm length scale percent size ratio',
  ],
  [
    'Models & fit',
    'Fit gauge',
    '#fit-gauge',
    'Test how a peg fits a hole.',
    'clearance printed gauge pin peg hole diameters tolerance size strip test stl',
  ],
  [
    'Models & fit',
    'Heat-set inserts',
    'reference/heat-set-inserts.html',
    'Look up pilot hole sizes.',
    'dimensions heatset hardware screw nut insert threads m2 m3 m4 m5 m6 brass metric',
  ],
  [
    'Models & fit',
    'Kumiko Leaf box',
    'models/library.html#box',
    'Preview a hinged box with leaf panels.',
    'wood lattice design preview storage',
    'kumiko',
  ],
].map(([group, name, href, description, keywords, key]) => ({
  group,
  name,
  href,
  description,
  keywords,
  id:
    key ||
    href
      .split('/')
      .pop()
      .replace(/^#|\.html$/g, ''),
}))
