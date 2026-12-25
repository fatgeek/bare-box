# Bare Box icon theme

Draw the moment a maker realizes they need the tool. One glance at **32 px** should tell the story. At **48 px** there’s room for a small, familiar frustration to make someone smile.

## Start with these three

| Reference | What the maker sees | What makes it work |
| --- | --- | --- |
| [Spool check](../web/tool-icons/spool-check.svg) | Will this last the print? | A straight, empty drum with one last ridiculous curl. |
| [Fix stringing](../web/tool-icons/stringing.svg) | Why are my towers tied together? | The towers are perfectly rigid. The strands are out of control. |
| [Purge cost](../web/tool-icons/purge-cost.svg) | All that waste for one gear? | A mountain of filament dwarfs the finished part. |

Keep these three originals beside a new drawing. Match their visual weight, open space and sense of scale.

## Find the picture

1. Write the maker’s question in a single sentence. Name the physical object or file they’re looking at.
2. Pick the one thing that tells us what went wrong, what’s missing or what needs to change. Show it happening. A peg leaning over a tiny hole says more than a ruler.
3. Exaggerate just that detail. A last strand can dangle, a pile can tower, a gap can be painfully obvious. Keep the mechanics believable. Skip faces, speech balloons, punchlines and toy styling.
4. Compare with the nearest existing tool. Spool check shows how little is left on a reel. Leftover filament shows the offcut already in the cutters. Each needs its own silhouette.

For a model preview, show its unmistakable feature. The open lid and leaf motif identify Kumiko without requiring any model geometry.

## Drawing rules

| Element | Specification |
| --- | --- |
| Canvas | Transparent SVG with `viewBox="0 0 48 48"`, `width="48"` and `height="48"`. Leave about 2–4 units around the drawing. Center by eye. |
| Ivory `#ffefd7` | The recognizable object, fixture, or printed part. Use broad, solid shapes. |
| Vermilion `#ff6048` | The telling detail. It can be a strand, a missing piece, motion, stress, or the part being extracted. Let it dominate when the waste or problem dominates. |
| Negative space | Let the page show through holes, seams and cutouts. Check against Bare Box charcoal `#101416` and the hover surface `#1c2427`. |
| Edges | Use crisp geometric edges for hard parts. Keep shafts straight, flanges parallel and holes aligned. Give free filament smooth curves and round caps. Aim for 2–3 units on strokes and important gaps. |

The whole catalog shares the same two inks. Shape carries the meaning even in grayscale. Leave out color coding by tool or category, background tiles, gradients, glows, shadows, photographic texture, rendered plastic and decorative detail. Avoid lettering. A recognizable symbol such as the price tag’s dollar cutout is enough.

## Existing subjects

| Tool | Distinctive moment |
| --- | --- |
| Print pricing | A nozzle prints the loop through its own price tag. |
| Finish by | A stopwatch races the last slice of time. |
| Kit planner | One loose piece is holding up the whole kit. |
| Purge cost | A tiny gear sits beside a huge pile of waste. |
| Spool check | One last turn hangs from an empty reel. |
| Leftover filament | Cutters take a last little snip. |
| PLA vs PETG | One test strip cracks while another bends double. |
| Fix stringing | Strands practically tie two test towers together. |
| 3MF to STL | One faceted part escapes a project file. |
| Scale calculator | A tiny cube grows into a much larger copy. |
| Fit gauge | An oversized peg meets the smallest hole. |
| Heat-set inserts | A hot iron meets the bore of a knurled insert. |
| Kumiko Leaf box | A raised lid reveals the leaf panel. This is a model preview. |

## Add a new icon

Sketch the silhouette at actual size first. For a Kie.ai sketch, substitute the subject and the single exaggeration in this prompt.

> Small 3D printing tool icon. Show [specific object and problem]. Exaggerate [one revealing detail]. Flat ivory #ffefd7 for the object and vermilion #ff6048 for the problem, on charcoal #101416 for review. Keep the rigid parts mechanically accurate. Bold silhouette and clear open cutouts at 32 pixels. Dry visual humor. No text, faces, borders, gradients, lighting or scenery.

Redraw the best idea as clean vector paths. Keep the SVG self-contained, ideally around 1 KB. Use a short descriptive `<title>`, true cutouts and simple paths. Leave out external links, fonts, scripts, embedded images and editor metadata.

1. Match the stable `id` in [web/catalog.js](../web/catalog.js). Save the file as `web/tool-icons/<id>.svg`. The directory and tool switcher select it automatically. Navigation controls use a separate set in `web/icons.js`.
2. Hide labels and compare with the three references at 32 and 48 px on dark surfaces. Check that the silhouette and action survive. Zoom in to inspect joints, gaps and alignment. Then return to 32 px for the decision.
3. Check the actual directory, search, favorites, recent items and switcher on phone and desktop. Detailed rows use 48 px. Compact rows and the switcher use 32 px. Keep adjacent names legible and use empty `alt` on these decorative images so the tool name is spoken once.
4. Add the new subject to this guide. Run `npm test` and `npm run test:browser`. Show the artwork in context for review before publishing.
