# Selecting regions on images (manuscripts.html, images.html)

Session of 2026-12-14. Behavior added where indexed regions are drawn over a pannable image.

## What changed

- **Hover:** unchanged (tooltip with the diplomatic or normalized text).
- **Click:** still copies the passage URN and text. It also *selects* the region (`.roi.selected`: thick yellow border, fill-opacity .02) and marks the related passages on the same image (`.roi.related`: thick dashed pink border). Iliad passage: the scholia indexed to it. Scholion: the Iliad passage it comments on. A click on empty image clears the selection. The toast says how many passages were marked.
- **Double click on a region:** opens the region at full resolution in a new tab (`window.open`, IIIF region `x,y,w,h` in pixels, size `full`). Double click elsewhere still zooms in (the viewer's own behavior); Shift-double-click zooms out everywhere. The viewer's dblclick handler is bypassed only over a region, by a capture-phase listener.

## Where

- New `src/roi-select.js` (pure `buildCommentaryLinks`, `iliadReference`, `regionPixels`, `fullResolutionRegion`; DOM class `RegionSelect`) and `src/roi-select.css`, inlined by both apps. `iliad-scholia.js` is now also inlined in both (for `commentaryPairs`, `iliadVersions`, `resolveRange`, `splitReference`).
- `images.html` uses `TextRegions` (`src/text-regions.js`), which now owns a `RegionSelect`. `manuscripts.html` has its own copy of the hover/click code in `src/apps/manuscripts/app.js`; it creates a `RegionSelect` and `copyAt` calls it. The two copies were not merged.
- Related passages are matched by reference, not version: an index entry for `1.2-1.3` in Venetus B marks 1.2 and 1.3 of whichever version the image shows. Ranges are resolved in the text of the version the entry names; an unresolvable single reference (`2.7`) still counts as written; `UNKNOWN` and the like count for nothing.
- Tests: `test/roi-select.test.js`.

## Not done / to know

- `text-image.html` shows region pictures, not a pannable image, and is unchanged.
- Related passages that are on another page or image are not marked (nothing to mark); the toast says none is indexed to it on this image.
- Not tried in a browser by Claude: the DOM glue is tested with a stand-in for the DOM, and the built pages parse. Try in Safari: click on an Iliad line, a scholion, empty space; double-click a region, double-click empty space.
