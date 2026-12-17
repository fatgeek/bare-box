![Bare Box 3D print pricing calculator with a blue spiral vase on a printer bed](docs/hero.jpg)

# Bare Box

Bare Box is a free, open-source toolkit for 3D printing. Find a print for the last few grams on a spool, convert 3MF files to STL, check a fit or plan and price a batch. The tools run in your browser without an account.

[Software · MPL 2.0](LICENSE) · [Models and guides · CC BY 4.0](web/content-license.txt) · [Licensing details](web/licenses.txt)

Open `web/index.html` for the tool directory. Search by name or task with **/**, press **Enter** to open the first match, or use the grouped sidebar. On a phone, tap the menu to switch tools. Star frequently used tools and switch between illustrations and a compact list. Favorites and the layout preference stay in the current browser.

Work out what to charge for a 3D print, from one prototype to a small production run. The default vase takes 5½ hours and uses 125 g of filament. With the Etsy US example rates, it costs $14.47 including selling fees. A $20.68 quote leaves $6.21 in profit. Add any applicable listing fees to extras.

## Price a job

1. Choose **Print pricing** or open `web/index.html#pricing`. Drop in a G-code, BGCODE or sliced 3MF file, or enter the weight and time yourself. An unsliced model needs a pass through your slicer first.
2. Set the finished quantity. Imports use whole-batch totals. For manual estimates, choose **Per item** or **Whole batch** to match your slicer.
3. Enter your filament, power, machine wear, failure rate, labor, packaging and selling costs. Choose a target profit margin. Switching currencies changes the labels without converting the amounts.
4. Check the break-even price and profit. **Show math** explains the calculation. Enter a buyer’s offer to see what you would earn or lose.

Copy the quote or print it to PDF. The customer gets the item, quantity, prices and tax note. Your costs and profit stay off the quote.

## More tools

| Tool | What you can do |
| --- | --- |
| Spool Check | Search by manufacturer to fill in the [estimated empty weight](docs/spool-weights.md), or enter your own. Check whether the spool will finish a job. |
| Finish By | Schedule plate changes backward from a deadline and export a CSV. |
| Purge Cost | Compare the cost per copy across two plate layouts, including waste. |
| Kit Planner | Count complete kits and find the parts you still need to print. |
| Fit Gauge | Download a labeled STL to test hole sizes with a real peg. |

## Standalone tools and guides

The directory includes pages that also open directly. No account or model marketplace is required.

- [Leftover filament finder](web/tools/leftover-filament.html) filters eleven original small prints by remaining grams and reserve. It also compares sliced files with weight metadata locally, per plate. For multicolor jobs, check each material separately. Spool Check passes weights in the URL fragment only.
- [3MF to STL](web/tools/3mf-to-stl.html) exports one mesh instance or all placed meshes to a binary STL in millimeters. It handles nested transforms, reflections and linked model files inside the package. Slicer attributes, materials and colors are lost. No boolean merging, model repair or reconstruction from G-code. Limits include 24 MiB of uncompressed model XML, 500 mesh instances, and 500,000 triangles or vertices per build.
- [PLA vs PETG](web/materials/pla-vs-petg.html) compares standard materials by project and equipment.
- [Heat-set inserts](web/reference/heat-set-inserts.html) lists specific metric inserts and generates test strips from a chart or custom dimensions.
- [Stringing](web/troubleshooting/stringing.html) suggests the first test and provides a two-tower STL.

The [model source](docs/catalog.scad) and [catalog builder](docs/catalog.py) document the geometry and estimate settings. With OpenSCAD and PrusaSlicer 2.9.2 on PATH, run `python3 docs/catalog.py` to regenerate the STLs and weights. Keep the generated G-code temporary. Reference estimates assume 1.75 mm filament, a 0.4 mm nozzle, 0.2 mm layers, 2 perimeters, 4 solid layers above and below, 15% grid infill and no skirt. PLA and PETG use assumed densities of 1.24 and 1.27 g/cm³. Re-slice each STL for your printer before relying on the estimate. These models have been checked in a slicer only.

### External models

To list a reviewed model, add its name, detail, modelUrl and estimated weights in grams (`pla` and/or `petg`) to [external.js](web/models/external.js). The finder shows the source hostname and **View model** for the selected material when a weight is available. Only original models offer **Download STL**. Private submissions never appear automatically.

## Maintaining the directory

Edit [web/catalog.js](web/catalog.js) to add, reorder, regroup or remove a destination. Each entry points to a calculator hash or a relative HTML file. The hash or final filename without its extension is the unique key for navigation and favorites. Keep it stable when renaming a label. Use a matching 240 × 192 WebP in `web/art/` (editable SVG masters in `docs/art/`) or specify an existing illustration with `art`. The sidebar uses [Lucide](web/lucide-license.txt) symbols in `web/icons.js`.

Calculator modules register the matching ID via `tools.register` and load from the main document. Standalone pages use the shared header and scripts from an existing page. The navigation tests check every destination and simulate a catalog change.

## Open a gauge in a slicer

**Download STL** saves the model locally. **Open in EasyPrint** sends the same generated file to Printables and opens a new tab. You may need to sign in. On desktop, **Open in PrusaSlicer** uses the installed app and may prompt you to allow it to open.

Only a slicer button starts an upload. The [Printables import link](https://slicer.printables.com/developers/import) expires after 30 minutes. Your quote and any files imported into Pricing stay on your device. If you serve the app with a Content Security Policy, allow `https://slicer.printables.com/import` in `connect-src`.

## Feedback on a hosted copy

The hosted contact form accepts suggestions, bug reports and model requests. **Suggest a model** in the leftover filament finder opens the form with the tool and request type selected. The visitor chooses a tool, writes a message and can include an email address for a reply. Visitors can paste a model page URL from any site, describe an idea or do both. Files, quotes and calculator inputs stay out of the request.

Local copies do not send feedback anywhere. To enable it on your own host, load `feedback.css` and defer `feedback.js` after the other scripts on each page. Set the script's `data-feedback` attribute to your same-origin POST endpoint. The JSON fields are `id` (a retry identifier), `kind` (`suggestion`, `bug` or `model`), `tool` (the catalog key or `general`), `message` (up to 3,000 characters) and `email` (empty when omitted). Model requests may include a `modelUrl` (an HTTP or HTTPS page URL up to 2,048 characters). The message may be empty when a link is supplied. Only return `{"ok":true}` after a successful private save. Keep delivery settings server-side and document your handling of submitted data.

## Install on a phone

Open the hosted site in a browser and tap **Install** in the header. Android opens its install prompt when available. On iPhone and iPad, use **Share → Add to Home Screen** in Safari and turn on **Open as Web App** if shown. The home-screen icon opens Bare Box in its own window. Opening the HTML file directly skips installation.

## Run locally

The `web/` directory contains the complete app. It runs without a build, backend or external scripts. Slicer files are read in the browser. Saved rates and empty spool weights use local storage only when you choose to save them.

For local HTTP testing, run `python3 -m http.server 8000 --bind 127.0.0.1 --directory web` and open `http://127.0.0.1:8000/`.

## Tests

Use Node.js 20 or later for the pricing and mesh checks. The browser tests also use Playwright, Chromium and Python 3. They generate small synthetic slicer files in a temporary directory.

```sh
npm test
npm ci
npx playwright install chromium
npm run test:browser
```

### Browser worker for hosted conversion

Local file use keeps the native XML parser. For a hosted build, run `npm ci` and bundle `web/mesh-worker.js` with esbuild for the browser. Set the converter script element’s `data-worker` to the same-origin bundle URL and ship `web/mesh-license.txt`. The worker reads the archive locally and transfers only the requested STL back to the page. The original 3MF stays on the device.

## Licensing

- **Software** is open source under the [Mozilla Public License 2.0](LICENSE). When distributing changed MPL files, keep them under the MPL and make their source available to recipients. For a minified bundle, tell recipients where to get that source.
- **Original models and guide text** are available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This covers the [OpenSCAD designs](docs/catalog.scad), [STLs and model previews](web/models/) and original educational text. You can share, adapt and sell prints. Credit Bare Box, link to the source and license, and note changes when sharing.
- **Branding** is reserved. Replace the Bare Box logo and app icons in a rebranded fork. The licenses grant no trademark rights.
- **Other works** keep their own terms, including [Inter](web/inter-license.txt), [Manrope](web/manrope-license.txt), [Lucide](web/lucide-license.txt), [XML parser dependencies](web/mesh-license.txt), the CC0 stringing photo and externally linked models.

See the [license guide](web/licenses.txt) for scope and an example credit.
