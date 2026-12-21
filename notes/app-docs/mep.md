# mep.html — page layout (*mise en page*)

Step 1 of the app specified in `notes/specs/mep.md`: look at the layout of a page of the Venetus A, as the HMT data records it. Later steps will compare it with the predictions of the proximity and zone theories.

## User options and display

- **Manuscript**: the Venetus A (`urn:cite2:hmt:msA.v1:`), chosen automatically; there is no menu.
- **Page**: a menu of the pages that have (1) one or more scholia of the main section of the scholia (`urn:cts:greekLit:tlg5026.msA.hmt:`), that is, a DSE record naming such a scholion, and (2) no DSE errors. Other problems (invalid characters, commentary index problems) do not exclude a page. Previous and next buttons (and `[` and `]`) move through the menu in codex order. The count of pages offered is shown.
- **The page image** (IIIF, pan and zoom, as in `manuscripts.html`) with regions of interest **only** for the *Iliad* text (red) and the main scholia (blue). Other zones of scholia (interior, exterior, interlinear, …) and other texts are left out. A scholion whose rectangle overlaps that area (it starts above the *Iliad* and goes on beside it, or starts beside it and goes on below) is replaced by the rectangles left when the overlap is trimmed away (step 2); the pieces are one scholion for hovering. A dashed rectangle outlines the smallest rectangle that contains all the *Iliad* lines of the page.
- **Page zones**, worked out from the *Iliad* block (see below): the whole physical page (dotted grey outline) and the **target area for scholia** (purple outline and light fill), the upper, exterior and lower scholia blocks together, a C round the *Iliad* block. The exterior block is on the right of a recto and the left of a verso.
- **Main scholia / Proximity RoIs**: two checkboxes. The main scholia (as indexed, trimmed) are on by default; the proximity regions (green, below) are off by default. Either can be turned on or off; hovering a proximity region works like hovering the scholion (both its regions mark together, and the tip says it is a position in the proximity model).
- **Show page image**: a checkbox, off by default. Off, the regions are drawn on a plain light background; on, over the page image.
- **Hover**: over an *Iliad* line, a tip shows its reference (`Iliad 3.377`) and the main scholia that comment on it; while the pointer is over a region, the line is highlighted very strongly (heavy outline, dense fill), the scholia that comment on it strongly, and every other region fades. Over a scholion, the tip shows its reference and the *Iliad* passage it comments on (`Iliad 3.387`, runs of lines as `1.5–8`), taken from the commentary index (so lines on other pages are named too); the scholion and the *Iliad* lines of the page it comments on are highlighted in the same way. Touch: a tap shows the tip.

## What counts as a DSE error

A page's DSE errors are the DSE problems of `dsecheck-viz.html` as `src/page-problems.js` counts them: DSE records that put a scholion on the page though the editions lack it (`unknownScholia`), plus scholia of the editions that no DSE record names, placed on the page of the *Iliad* line they comment on (`missingScholia`). The other problems that `hmt-mom-viz.html` adds (commentary index, invalid characters) are not DSE errors and do not exclude a page.

## Trimming scholia (step 2)

HMT indexes a scholion by one rectangle, which can overlap the area of the *Iliad* (the dashed rectangle) when the scholion wraps around it. `trimRoi` in `src/mep.js` takes the overlap away and cuts what is left into rectangles: a strip above the area and one below it, each as wide as the scholion's rectangle, and between them a strip on each side of the area. A scholion that starts above the *Iliad* and goes on beside it so becomes a wide rectangle above and a rectangle beside; one that starts beside and goes on below becomes a rectangle beside and a wide one below. Pieces thinner than 0.3% of the image are dropped; a rectangle that does not overlap the area is left alone. All the pieces of a scholion carry its passage, so hovering over one highlights all of them, with the *Iliad* lines it comments on, and hovering over a commented *Iliad* line highlights every piece of its scholia.

## Zones of a page

The archive's `pageblocks-va` collection (data model `urn:cite2:hmt:pagezones.v1:`) and the work zone (the rectangle round everything indexed on the page) are no longer used. The zones follow from the *Iliad* block of the page, the smallest rectangle round all its *Iliad* lines (the dashed rectangle), by `pageZones` in `src/mep.js` with the proportions in `ZONE_RATIOS`, measured on one recto, VA085RN_0086 (85 recto), where the RoIs of the page and of the four blocks are marked: *Iliad* block 0.1516,0.2361,0.4452,0.4918; exterior 0.5975,0.2320,0.2048,0.4948; upper 0.1599,0.1256,0.6407,0.1067; lower 0.1425,0.7271,0.6635,0.1062; page 0.0449,0.0708,0.8380,0.8658. With `W` and `H` the width and height of the *Iliad* block (recto):

- exterior block: from the right edge of the *Iliad* block, 0.46 W wide, as high as the *Iliad* block;
- upper block: ends where the *Iliad* block starts, 0.217 H high; lower block: starts where it ends, 0.2159 H high; both reach from the left edge of the *Iliad* block to the outer edge of the exterior block;
- page: 0.2397 W beyond the *Iliad* block on the inner side, 0.1826 W beyond the exterior block, 0.1192 H above the upper block and 0.2084 H below the lower block.

The sample page's own blocks differ from these by up to about 0.013 (the upper and lower blocks in the sample are not exactly as wide as each other, or as the *Iliad* block and the exterior block together); the whole page comes out within 0.0015. For a verso (page name ends in `v`) everything is mirrored about the middle of the *Iliad* block. Only one page has been measured, so check the zones on other pages; change `ZONE_RATIOS` if needed. A page with no *Iliad* lines, or whose name ends in neither `r` nor `v`, gets no zones and no proximity regions.

## The proximity theory

The theory: scholia are placed as close as possible to the *Iliad* line they comment on. `proximityItems` and `proximityLayout` in `src/mep.js` give each main scholion of the page a rectangle outside the *Iliad* area:

- **Area**: the area of the rectangles the scholion occupies, the trimmed pieces, so a scholion shared by two rectangles counts both.
- **Shape**: one rectangle of that area. The theory does not fix a shape, so the width/height ratio (in pixels) of the rectangle the scholion is indexed with is preferred, but a block may be reflowed narrower and taller (it is never made wider than indexed, nor narrower than 0.4 wide per 1 high), in steps of 1.6, each step costing a little extra distance (0.03 image heights per ln unit of change of shape). This lets the very flat scholia (up to 24:1) fit the exterior column. The hover tip says when a block has been reflowed.
- **Target**: the middle of the *Iliad* line it comments on (the mean of the middles, if several lines of the page). Distance is between the middle of the proximity rectangle and the target, in pixels. A scholion that comments on no *Iliad* line of the page gets no proximity region (the note under the page counts them).
- **Free space**: the target area (the smallest rectangle round the three scholia blocks, minus the *Iliad* block, is exactly the target area), minus the *Iliad* area (the dashed rectangle) and minus the regions already given. Scholia stay within the target area under every theory. **Proximity regions never overlap each other and are in document order.** Document order is the order of the scholia references (`1.9` before `1.28`); a scholion reads after another if it is entirely below it, or in the same rows and entirely to its right (the reading order of the page: upper strip, then the exterior, then the lower strip). Blocks left unplaced do not take part in the order. The scholia of a page overlap one another in the manuscript, so the target area can be too small for all of them; a scholion for which no free place is left is not placed, and neither is one too large for the target area (the note under the page counts them by reason: no *Iliad* line on the page, too large, no room in document order).
- **Optimisation**: place as many scholia as possible and, among those layouts, minimise the total distance to the targets. Solved heuristically: a greedy placement (each scholion at the free place nearest its target, tried on a grid of 0.4% of the image height) is run for several orders (top of the page down by target, largest first, four fixed shuffles); each result is improved by re-placing every scholion in turn, given all the others, while that shortens its distance; the best result is kept. It is not guaranteed to be the global optimum.

## Optional URL parameters

`?page=<page URN>` opens a page, if it is one of those offered.

## Data sources

The current HMT release (or one loaded from a file): the DSE relation set, the codex model (`codices`), the image catalog, the editions (to resolve ranges in the commentary index) and the commentary index (`src/iliad-scholia.js`, `src/roi-select.js`: `buildCommentaryLinks`, which now also has `iliadRefsOf` and `scholiaOf`).

## Implementation

`src/mep.js` (pure; tests in `test/mep.test.js`): `venetusA`, `isMainScholion`, `layoutRegions`, `analyzablePages`, `boundingRoi`, `formatRefs`. UI in `src/apps/mep/` (`index.html`, `style.css`, `app.js`).

## Notes

- `version.txt` needs an entry `mep.html` (the build refuses an app without one); I do not edit that file.
- The page list is computed with the same code as `hmt-mom-viz.html` (all checks over the whole release), so loading takes a few seconds longer than for the plain browsing apps.
