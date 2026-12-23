# mep.html — page layout (*mise en page*)

Step 1 of the app specified in `notes/specs/mep.md`: look at the layout of a page of the Venetus A, as the HMT data records it. Later steps will compare it with the predictions of the proximity and zone theories.

## User options and display

- **Manuscript**: the Venetus A (`urn:cite2:hmt:msA.v1:`), chosen automatically; there is no menu.
- **Page**: a menu of the pages that have (1) one or more scholia of the main section of the scholia (`urn:cts:greekLit:tlg5026.msA.hmt:`), that is, a DSE record naming such a scholion, and (2) no DSE errors. Other problems (invalid characters, commentary index problems) do not exclude a page. Previous and next buttons (and `[` and `]`) move through the menu in codex order. The count of pages offered is shown.
- **The page image** (IIIF, pan and zoom, as in `manuscripts.html`) with regions of interest **only** for the *Iliad* text (red) and the main scholia (blue). Other zones of scholia (interior, exterior, interlinear, …) and other texts are left out. A scholion whose rectangle overlaps that area (it starts above the *Iliad* and goes on beside it, or starts beside it and goes on below) is replaced by the rectangles left when the overlap is trimmed away (step 2); the pieces are one scholion for hovering.
- **Page zones**, worked out from the *Iliad* block (see below): the whole physical page (dotted grey outline) and the **target area for scholia** (the upper, exterior and lower scholia blocks together, in a light purple fill with no outline). The *Iliad* block itself is not drawn. The exterior block is on the right of a recto and the left of a verso.
- **Main scholia / Proximity RoIs**: two checkboxes. The main scholia (as indexed, trimmed) are on by default; the proximity regions (green, below) are off by default. Either can be turned on or off; hovering a proximity region works like hovering the scholion (both its regions mark together, and the tip says it is a position in the proximity model).
- **Zone RoIs**: a checkbox, off by default, next to the other two: the scholia where the zone theory puts them (rose rectangles; see below). Hovering one works as for the others.
- **Show page image**: a checkbox, off by default. Off, the regions are drawn on a plain light background; on, over the page image.
- **Warning**: with the proximity regions on, a panel at the top right of the page appears when the scholia flow off the bottom of the target area (it says whether that is because their total area, `areaCheck` in `src/mep.js`, is more than the target area's, and by how much they flow off), or when some scholia are not placed (they comment on no *Iliad* line of the page, or no place in document order); the latter are listed with their references in document order. It is hidden when neither applies or the proximity regions are off.
- **Hover**: over an *Iliad* line, a tip shows its reference (`Iliad 3.377`) and the main scholia that comment on it; while the pointer is over a region, the line is highlighted very strongly (heavy outline, dense fill), the scholia that comment on it strongly, and every other region fades. Over a scholion, the tip shows its reference and the *Iliad* passage it comments on (`Iliad 3.387`, runs of lines as `1.5–8`), taken from the commentary index (so lines on other pages are named too); the scholion and the *Iliad* lines of the page it comments on are highlighted in the same way. Touch: a tap shows the tip.

## What counts as a DSE error

A page's DSE errors are the DSE problems of `dsecheck-viz.html` as `src/page-problems.js` counts them: DSE records that put a scholion on the page though the editions lack it (`unknownScholia`), plus scholia of the editions that no DSE record names, placed on the page of the *Iliad* line they comment on (`missingScholia`). The other problems that `hmt-mom-viz.html` adds (commentary index, invalid characters) are not DSE errors and do not exclude a page.

## Trimming scholia (step 2)

HMT indexes a scholion by one rectangle, which can overlap the area of the *Iliad* (the dashed rectangle) when the scholion wraps around it. `trimRoi` in `src/mep.js` takes the overlap away and cuts what is left into rectangles: a strip above the area and one below it, each as wide as the scholion's rectangle, and between them a strip on each side of the area. A scholion that starts above the *Iliad* and goes on beside it so becomes a wide rectangle above and a rectangle beside; one that starts beside and goes on below becomes a rectangle beside and a wide one below. Pieces thinner than 0.3% of the image are dropped; a rectangle that does not overlap the area is left alone. All the pieces of a scholion carry its passage, so hovering over one highlights all of them, with the *Iliad* lines it comments on, and hovering over a commented *Iliad* line highlights every piece of its scholia.

## Zones of a page

Zones come from one of two sources; the page note says which ("zones from the page frame in the release" or "zones estimated (no frame for this page in the release)").

### Zones from the page frame (preferred)

The HMT release has a dataset with data model `urn:cite2:hmt:pagezones.v1:` (collection `urn:cite2:hmt:pageroi.v1:`; columns `PageZone|Folio|ImageRoI|Label`). Each record is a frame RoI on a page image that stands for a physical page **285 mm wide × 390 mm high** (`FRAME_MM` in `src/mep.js`; `pageFrames(release)` reads them, keyed on the `Folio` and `ImageRoI` headers). `pageZonesFromFrame` scales mm to the frame (`sx = frame.w/285`, `sy = frame.h/390`) and builds:

- *Iliad* block: top and bottom are the min and max Y of the indexed *Iliad* lines; it is 105 mm wide and starts 47 mm from the interior side (left on a recto, right on a verso), so it runs 47 to 152 mm from the interior edge. It is a fixed width, so it is narrower than the indexed lines (median about 138 mm), and trimming, zone assignment and proximity all use this block.
- exterior block: 28 mm beyond the *Iliad* block on the exterior side, 64 mm wide, from 15 mm above to 15 mm below the *Iliad* block.
- upper block: from the *Iliad* block's edge to the outer edge of the exterior block, ending at the top of the exterior block, 40 mm high.
- lower block: same horizontal extent, starting at the bottom of the exterior block, 50 mm high, then extended to 95% of the frame height (`LOWER_ZONE_REACH`).
- page: the frame itself.

The frame is used only if its image is the image being displayed; otherwise the app uses the estimated zones below. In `hmt-2026n.cex` some folios have a frame on a different image from the one the DSE records use (e.g. 82 recto: frame on VA082RN_0083, DSE on VA082RN_0254), and 57 of 293 offered pages used frames.

### Estimated zones (fallback)

The work zone (the rectangle round everything indexed on the page) is not used. The zones follow from the *Iliad* block of the page, the smallest rectangle round all its *Iliad* lines (the dashed rectangle), by `pageZones` in `src/mep.js` with the proportions in `ZONE_RATIOS`, measured on one recto, VA085RN_0086 (85 recto), where the RoIs of the page and of the four blocks are marked: *Iliad* block 0.1516,0.2361,0.4452,0.4918; exterior 0.5975,0.2320,0.2048,0.4948; upper 0.1599,0.1256,0.6407,0.1067; lower 0.1425,0.7271,0.6635,0.1062; page 0.0449,0.0708,0.8380,0.8658. With `W` and `H` the width and height of the *Iliad* block (recto):

- exterior block: from the right edge of the *Iliad* block, 0.46 W wide, as high as the *Iliad* block;
- upper block: ends where the *Iliad* block starts, 0.217 H high; lower block: starts where it ends, 0.2159 H high; both reach from the left edge of the *Iliad* block to the outer edge of the exterior block;
- page: 0.2397 W beyond the *Iliad* block on the inner side, 0.1826 W beyond the exterior block, 0.1192 H above the upper block and 0.2084 H below the lower block.

The sample page's own blocks differ from these by up to about 0.013 (the upper and lower blocks in the sample are not exactly as wide as each other, or as the *Iliad* block and the exterior block together); the whole page comes out within 0.0015. These are for a **recto**.

A **verso** (page name ends in `v`) is not the mirror image of a recto, so it has its own measurements (`VERSO_SAMPLE`, from one verso: *Iliad* block 0.5072,0.2161,0.3451,0.4760; page 0.1146,0.0780,0.8289,0.8606; upper 0.2100,0.1166,0.6199,0.0888; exterior 0.2184,0.2054,0.2114,0.5117; lower 0.2200,0.7177,0.6308,0.1381). Each block is kept as its position and size relative to the *Iliad* block (`VERSO_RATIOS`), so it scales with the *Iliad* block of any other verso. Its blocks do not all touch the *Iliad* block: there is a gap between it and the exterior block (on the left), the exterior block is a little taller than the *Iliad* block, and the upper block ends before the right edge of the *Iliad* block. The target area is the three blocks as they are: the free space for scholia is **the union of the three rectangles**, not a rectangle round the *Iliad* block minus the *Iliad* block, so the gap is not available to scholia. Only one recto and one verso have been measured, so check the zones on other pages and adjust the numbers if they are off. **The lower zone is extended**, for recto and verso alike, down to 95% of the height of the physical page rectangle, measured from its top (`LOWER_ZONE_REACH`), when the measured zone ends higher, because the pages that were measured are shorter than the ones they model; its top, left and width are unchanged, and the bounds are extended to match (`pageZones(iliad, side, 0)` gives the zones as measured). A page with no *Iliad* lines, or whose name ends in neither `r` nor `v`, gets no zones and no proximity regions.

## The proximity theory

The theory: scholia are placed as close as possible to the *Iliad* line they comment on. `proximityItems` and `proximityLayout` in `src/mep.js` give each main scholion of the page a rectangle outside the *Iliad* area:

- **Area**: the area of the rectangles the scholion occupies (the trimmed pieces, so a scholion in two rectangles counts both), with areas that overlap other scholia shared out evenly: take the area of its regions, deduct the overlaps, add back its share of them (`sharedAreas`, computed exactly on the grid made by the rectangle edges). The areas of all the scholia of a page so add up to the area covered by their rectangles; the same total is what the area check compares with the target area.
- **Rules** (the definition of the model):
  - Scholia are placed in the target area in successive **document order** (the order of the references, `1.9` before `1.28`, `compareDocumentOrder`): each begins at the same height as the one before it, or lower; when it begins at the same height it is to the right of it.
  - Scholia **may not overlap** each other or the *Iliad* block, and stay within the horizontal (X) bounds of the target area.
  - A placement is judged by the height (Y) of the **midpoint** of each scholion against the height of the middle of the **first *Iliad* line it comments on** (the first of those on the page). The aim is the smallest **sum of the Y differences** for the page. The midpoint of a scholion of several rectangles is the centre of its area.
  - There may be **vertical gaps** between scholia, and scholia may begin at the same height (side by side, if they do not overlap).
  - A scholion may be **reshaped**. The theory fixes its area, not its shape. It is a rectangle, the indexed shape preferred and otherwise narrower and taller (down to 0.4 wide per 1 high, in steps of 1.6), or it **wraps** like running text, as up to three adjoining rectangles: a first line from some point to the right edge of the free run, full lines, and a last line from the left edge. Lines are `LINE_HEIGHT` (0.009 of the image height, rounded to the 0.004 grid) tall. A wrapped shape is chosen only when it brings the midpoint closer by more than a small preference margin (`WRAP_PENALTY`, 0.003 of the image height; the indexed shape has a smaller one, `SHAPE_PENALTY`).
  - If the total area of the scholia is more than the target area, they may **flow off the bottom** (never beyond the X bounds, and down to twice the image height at most). Otherwise they stay inside it, unless that is impossible in document order. The warning says when they flow off, and by how much.
- **Method**: two layouts are computed and the one with the smaller sum of Y differences is kept. (1) *Running text*, solved exactly: the free space of the target area (and, if the scholia flow off it, rows below), read row by row from left to right and top to bottom, is a tape of area; each scholion takes a stretch of the tape as long as its area, in document order, with gaps allowed, and its shape is what text flowing along the tape makes (a first line from some point on, full lines, a last line). The stretch each scholion takes is found by dynamic programming over the whole page, so that it can be best to push the first scholia up into the upper zone, where their midpoints lie above their lines, so that the later ones fall nearer theirs. (2) *Rectangles*: a greedy placement in document order of single rectangles (the indexed shape preferred) or wrapped shapes, each at the position whose midpoint is closest to its target on a grid of 0.4% of the image height. The first is optimal among running-text layouts (on a grid of 1/3000 of the tape); the second can win when separate rectangles side by side serve better. Neither is proved optimal among all the shapes the rules allow.
- **Target**: the middle of the first *Iliad* line it comments on that is on the page. A scholion that comments on no *Iliad* line of the page is not placed (the note and the warning list them).
- **Display**: the proximity rectangles are green (a wrapped scholion is several rectangles with the same reference); hovering one gives its reference, how far its midpoint is above or below its *Iliad* line, and whether it was reshaped or wrapped. The note under the page gives the total height difference, as a percentage of the page height.


## The zone theory

In the zone theory a scholion goes to a zone of the target area according to where the first *Iliad* line it comments on (the first of those on the page, as for the proximity theory) lies in the *Iliad* block, by the height of the middle of the line (`zoneOf`):

- top 25% of the block: the **upper** zone;
- bottom 25%: the **lower** zone;
- middle 50%: the **exterior** zone (a line exactly at 25% or 75% is exterior).

The three zones are read in a chain, upper, exterior, lower, as one tape of running text (`zoneLayout` in `src/mep.js`):

- **Upper zone**: the scholia follow one another in document order from the top-left corner of the zone, with no gaps. Nothing is optimised here. If they are more than the zone holds, they **flow into the exterior zone**, at its top, **before any scholia of the exterior zone are added**.
- **Exterior zone, and only there**: the scholia are placed after what flowed in from the upper zone, as in the proximity theory: document order, gaps allowed, no overlap, the sum of the differences between the height of the middle of each scholion and of the middle of its *Iliad* line as small as possible (the same exact running-text solution). They stay inside the zone if it holds them. If they are more than it holds, they **flow into the lower zone**, at its top, **before any scholia of the lower zone are added**.
- **Lower zone**: the scholia follow one another in document order from the start of the zone, or from where the exterior scholia ended if they flowed in. If they are more than the zone holds, they flow off its bottom, within its horizontal bounds.
- Scholia that comment on no *Iliad* line of the page are not placed (the note and the warning list them, as for the proximity theory).

The note under the page gives the total height difference of the zone layout, and the part of it in the exterior zone. The hover tip names the zone and gives the distance of the midpoint from its line.

## Optional URL parameters

`?page=<page URN>` opens a page, if it is one of those offered.

## Data sources

The current HMT release (or one loaded from a file): the DSE relation set, the codex model (`codices`), the image catalog, the editions (to resolve ranges in the commentary index) and the commentary index (`src/iliad-scholia.js`, `src/roi-select.js`: `buildCommentaryLinks`, which now also has `iliadRefsOf` and `scholiaOf`).

## Implementation

`src/mep.js` (pure; tests in `test/mep.test.js`): `venetusA`, `isMainScholion`, `layoutRegions`, `analyzablePages`, `boundingRoi`, `formatRefs`. UI in `src/apps/mep/` (`index.html`, `style.css`, `app.js`).

## Notes

- `version.txt` needs an entry `mep.html` (the build refuses an app without one); I do not edit that file.
- The page list is computed with the same code as `hmt-mom-viz.html` (all checks over the whole release), so loading takes a few seconds longer than for the plain browsing apps.
