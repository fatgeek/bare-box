// SPDX-License-Identifier: MPL-2.0
'use strict'
function diagnose() {
  const issue = byId('symptom').selectedIndex,
    dry = byId('dry').selectedIndex
  const next = [
    [
      'Check nozzle temperature',
      'Compare your temperature to the spool’s range. If there’s room, try the cooler test below.',
    ],
    [
      'Check the material profile',
      'Verify filament type, diameter and extrusion settings. If popping persists with dry filament, consult the printer maker’s extrusion troubleshooting guide.',
    ],
    [
      'Inspect the nozzle and travel path',
      'Check for residue using your printer maker’s guidance, then compare travel and retraction against the stock profile.',
    ],
    [
      'Restore the last good profile',
      'Slice the same towers with the earlier settings. If they print cleanly, reapply one change at a time.',
    ],
  ]
  const [title, reason] =
    issue < 2 && !dry
      ? [
          'Compare with a dry spool',
          'Moisture can cause strings and uneven flow. Keep the same settings and try a dry spool of the same grade before tuning retraction.',
        ]
      : next[issue]
  const notes = [
    'Start with the PLA preset for this printer.',
    'PETG can leave more fine hairs than PLA. Compare against another PETG print.',
    'Use the profile for the exact material.',
  ]
  byId('first').textContent = title
  byId('why').textContent = reason + ' ' + notes[byId('polymer').selectedIndex]
}
document.addEventListener('change', diagnose)
diagnose()
