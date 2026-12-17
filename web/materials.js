// SPDX-License-Identifier: MPL-2.0
'use strict'
function compare() {
  const use = byId('use').selectedIndex
  const bed = byId('bed').selectedIndex
  const suggestions = [
    [
      'PLA',
      'Fine lettering, facial features and edges tend to come out cleaner. PLA also makes removing supports easier.',
    ],
    [
      'PLA',
      'Choose PLA when stiffness and a clean fit matter more than impact resistance. Test any mating features first.',
    ],
    [
      'PETG',
      'PETG can flex more before breaking. Test the clip in its intended orientation and check how it behaves after repeated use.',
    ],
    [
      'PETG',
      'PETG is usually the better of these two for warm, damp conditions. Check UV resistance for the specific grade and allow drainage.',
    ],
    [
      'Check the heat rating',
      'Neither material is a reliable default for high heat. Compare the actual service temperature under load with each grade’s data sheet.',
    ],
  ]
  let [pick, reason] = suggestions[use]
  if (pick === 'PETG' && bed) {
    pick = bed === 1 ? 'Review printer limits' : 'Check the build plate'
    reason =
      bed === 1
        ? 'The part favors PETG, but your setup is PLA only. Use PLA for a fit prototype and verify the final material separately.'
        : 'Before using PETG, check that your hotend, bed and surface support it. Follow the surface maker’s release instructions.'
  }
  byId('pick').textContent = pick
  byId('reason').textContent = reason
}
document.addEventListener('change', compare)
compare()
