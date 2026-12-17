// SPDX-License-Identifier: MPL-2.0
'use strict'

// One record per identifiable spool, never a brand-wide default.
// The two readings are published values, not a confidence interval for a user's spool.
const spoolWeights = (() => {
  const catalog = (file, grams) => [
    'SpoolmanDB',
    grams,
    'https://github.com/Donkie/SpoolmanDB/blob/b2fa97b3d01dca6f6caf3dd802a7299eff7d4e30/filaments/' +
      file +
      '.json',
  ]
  const sample = (page, grams) => [
    'OnlySpoolz',
    grams,
    'https://www.onlyspoolz.com/portfolio/' + page + '/',
  ]
  const table = (grams) => [
    '3D Printing Wiki archive',
    grams,
    'https://3dprinting.stackexchange.com/questions/6558/is-there-a-table-or-list-of-tare-weights-of-empty-spools-of-various-manufacturer',
  ]
  const report = (forum, id, grams) => [
    'Community report',
    grams,
    'https://www.reddit.com/r/' + forum + '/comments/' + id + '/',
  ]
  const maker = (grams) => [
    'Polymaker',
    grams,
    'https://wiki.polymaker.com/polymaker-products/about-polymaker/polymaker-faq',
  ]
  const jessie = ['STL Denise 3D', 297, 'https://stldenise3d.com/how-much-do-empty-spools-weigh/']

  function spool(brand, model, first, second, note = '', aliases = '') {
    // Prefer the nominal spec when available. Otherwise use the rounded midpoint.
    const nominal = ['Polymaker', 'ELEGOO', 'HATCHBOX'].includes(first[0])
    const grams = nominal ? first[1] : Math.round((first[1] + second[1]) / 2)
    return { brand, model, grams, sources: [first, second], note, aliases }
  }

  return [
    spool(
      'Amazon Basics',
      'PLA · black plastic, 1 kg',
      catalog('AmazonBasics', 232),
      sample('spool-amazon-basicpla', 234),
      'Check for the 199 × 75 mm spool. Silk PLA uses a different spool.',
    ),
    spool('Amazon Basics', 'Silk PLA · 1 kg', catalog('AmazonBasics', 266), table(264)),
    spool(
      'Anycubic',
      'PETG · plastic, 1 kg',
      catalog('anycubic', 127),
      sample('spool-anycubic-petg-2024', 127),
      'Six large openings, 195 × 58 mm.',
    ),
    spool(
      'Atomic Filament',
      'PLA · 204 × 73 mm, 1 kg',
      sample('spool-atomic-filament-pla', 318),
      table(319),
      'For the older large spool.',
    ),
    spool(
      'Bambu Lab',
      'Reusable with cardboard core · 1 kg',
      ['SpoolVault', 250, 'https://www.spoolvault.com/guides/empty-spool-weights.html'],
      report('BambuLab', '1uryi5o', 248.5),
      'Leave the refill core in place. Remove any extra weights or desiccant.',
      'bambulab bbl',
    ),
    spool(
      'Devil Design',
      'PLA · 1 kg',
      catalog('devildesign', 260),
      sample('spool-devildesign-pla', 262),
      'For the 199 × 65 mm spool.',
    ),
    spool(
      'Devil Design',
      'PETG · 1 kg',
      catalog('devildesign', 260),
      sample('spool-devildesign-petg', 262),
      'For the 199 × 65 mm spool.',
    ),
    spool(
      'ELEGOO',
      'Rapid PLA+ · cardboard, 1 kg',
      [
        'ELEGOO',
        154,
        'https://us.elegoo.com/products/elegoo-rapid-pla-plus-filament-1-75mm-colored-1kg',
      ],
      sample('spool-elegoo-rapid-pla-plus', 156),
      'The manufacturer allows ±10 g. Check for the 56 mm wide spool.',
    ),
    spool(
      'eSUN',
      'PLA+ · 170 g cardboard version, 1 kg',
      catalog('esun', 170),
      report('3Dprinting', '1dfj8si', 169),
      'Some cardboard versions weigh only 147 g. Check the label before using this estimate.',
    ),
    spool('GEEETECH', 'PLA · plastic, 1 kg', catalog('geeetech', 180), table(180)),
    spool(
      'GST3D',
      'PLA · 196 × 63 mm, 1 kg',
      catalog('gst3d', 200),
      table(200),
      'Check the size. Other 1 kg spools can be heavier.',
    ),
    spool(
      'HATCHBOX',
      'ABS · older black spool, 1 kg',
      ['HATCHBOX', 225, 'https://www.hatchbox3d.com/pages/faq'],
      [
        'Historical spool table',
        226,
        'https://3dprinting.stackexchange.com/questions/6558/is-there-a-table-or-list-of-tare-weights-of-empty-spools-of-various-manufacturer',
      ],
      'For the 200 × 62 mm spool with a 32 mm hole.',
    ),
    spool(
      'Numakers',
      'PLA+ · 1 kg',
      sample('spool-numakers-pla-plus', 202),
      table(200),
      'For the 200 × 62 mm spool.',
    ),
    spool(
      'Overture',
      'PLA · four-window cardboard, 1 kg',
      sample('spool-overture-pla', 171),
      table(170),
      'For the older 200 × 65 mm spool. Other cardboard versions differ.',
    ),
    spool(
      'Polymaker',
      'Standard cardboard · 1 kg',
      maker(140),
      sample('polymaker_polysonic_pla_pro', 139),
      'Allow ±7 g. Check for the 200 mm spool, about 66 mm wide.',
      'polyterra polylite polysonic panchroma',
    ),
    spool(
      'Printed Solid',
      'Jessie PLA · plastic, 1 kg',
      catalog('printedsolid', 297),
      jessie,
      'Jessie plastic only. Cardboard and older designs differ.',
    ),
    spool(
      'Professional LAB',
      'PETG Black · 1 kg',
      catalog('professionallab', 180),
      sample('spool-professional-lab-petg-black', 180),
      'For the 195 × 55 mm spool. Excludes matte PETG.',
    ),
    spool(
      'Prusament',
      'PLA · original honeycomb, 1 kg',
      catalog('prusament', 193),
      table(193),
      'Original honeycomb sides and cardboard core.',
      'prusa',
    ),
    spool(
      'Prusament',
      'PETG Galaxy Black · original, 1 kg',
      catalog('prusament', 193),
      sample('spool-prusa-prusament-petg', 193),
      'Original honeycomb spool without NFC.',
      'prusa',
    ),
    spool(
      'Prusament',
      'PLA or PETG · NFC, 1 kg',
      catalog('prusament', 278),
      report('prusa3d', '1u898uu', 278),
      'Check for the NFC tag. The original spool is lighter.',
      'prusa',
    ),
    spool(
      'SUNLU',
      'Gen 3 reusable with core · 1 kg',
      report('3Dprinting', '1raryd6', 214.5),
      ['Scale report', 216.5, 'https://github.com/maziggy/bambuddy/issues/3727', '216–217'],
      'Include the cardboard core. The first report averages three spools. The second gives a range.',
      'v3 pla+ 2.0',
    ),
  ]
})()
