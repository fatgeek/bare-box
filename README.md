![Bare Box 3D print pricing calculator with a blue spiral vase on a printer bed](docs/hero.jpg)

# Bare Box

Work out what to charge for a 3D print, from one prototype to a small production run. The default vase takes 5½ hours and uses 125 g of filament. With the example rates, it costs $14.53 including selling fees. A $20.77 quote leaves $6.24 in profit.

[View the eight listing photos](listing-photos/)

## Price a job

1. Open `web/index.html` in a recent browser. Drop in a G-code, BGCODE or sliced 3MF file, or enter the weight and time yourself. An unsliced model needs a pass through your slicer first.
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

## Open a gauge in a slicer

**Download STL** saves the model locally. **Open in EasyPrint** sends the same generated file to Printables and opens a new tab. You may need to sign in. On desktop, **Open in PrusaSlicer** uses the installed app and may prompt you to allow it to open.

Only a slicer button starts an upload. The [Printables import link](https://slicer.printables.com/developers/import) expires after 30 minutes. Your quote and any files imported into Pricing stay on your device. If you serve the app with a Content Security Policy, allow `https://slicer.printables.com/import` in `connect-src`.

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

The bundled Inter and Manrope fonts include their [Inter](web/inter-license.txt) and [Manrope](web/manrope-license.txt) license notices.
