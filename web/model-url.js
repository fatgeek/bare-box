// SPDX-License-Identifier: MPL-2.0
'use strict'
// Parse only. Never fetch a submitted URL or try to discover a download behind it.
function modelPageUrl(value) {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value) || /[\s\\]/.test(value)) return null
  try {
    const url = new URL(value)
    if (url.username || url.password || url.href.length > 2048) return null
    if (/\.(stl|3mf|obj|gcode|bgcode|zip)\/*$/i.test(decodeURIComponent(url.pathname))) return null
    return url
  } catch {
    return null
  }
}
