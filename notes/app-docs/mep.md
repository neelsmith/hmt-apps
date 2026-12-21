# mep.html — page layout (*mise en page*)

Step 1 of the app specified in `notes/specs/mep.md`: look at the layout of a page of the Venetus A, as the HMT data records it. Later steps will compare it with the predictions of the proximity and zone theories.

## User options and display

- **Manuscript**: the Venetus A (`urn:cite2:hmt:msA.v1:`), chosen automatically; there is no menu.
- **Page**: a menu of the pages that have (1) one or more scholia of the main section of the scholia (`urn:cts:greekLit:tlg5026.msA.hmt:`), that is, a DSE record naming such a scholion, and (2) no DSE errors. Other problems (invalid characters, commentary index problems) do not exclude a page. Previous and next buttons (and `[` and `]`) move through the menu in codex order. The count of pages offered is shown.
- **The page image** (IIIF, pan and zoom, as in `manuscripts.html`) with regions of interest **only** for the *Iliad* text (red) and the main scholia (blue). Other zones of scholia (interior, exterior, interlinear, …) and other texts are left out. A scholion whose rectangle overlaps that area (it starts above the *Iliad* and goes on beside it, or starts beside it and goes on below) is replaced by the rectangles left when the overlap is trimmed away (step 2); the pieces are one scholion for hovering. A dashed rectangle outlines the smallest rectangle that contains all the *Iliad* lines of the page.
- **Page zones**: a solid purple rectangle for each zone the release has for the page in a collection that follows the page zones data model (`urn:cite2:hmt:pagezones.v1:`; at present `urn:cite2:hmt:pageblocks-va.v1:`, from `venetusAcollections/va-text-blocks.cex`): the `Folio` property is the page and `ImageRoI` the rectangle. It is drawn under the other regions, only on the image the regions are on (images are matched by their identifier, since the collection names them as `vaimg.v1` and the DSE as `vaimg.2017a`), and the legend lists it only if the release has such zones.
- **Show page image**: a checkbox, off by default. Off, the regions are drawn on a plain light background; on, over the page image.
- **Hover**: over an *Iliad* line, a tip shows its reference (`Iliad 3.377`) and the main scholia that comment on it; while the pointer is over a region, the line is highlighted very strongly (heavy outline, dense fill), the scholia that comment on it strongly, and every other region fades. Over a scholion, the tip shows its reference and the *Iliad* passage it comments on (`Iliad 3.387`, runs of lines as `1.5–8`), taken from the commentary index (so lines on other pages are named too); the scholion and the *Iliad* lines of the page it comments on are highlighted in the same way. Touch: a tap shows the tip.

## What counts as a DSE error

A page's DSE errors are the DSE problems of `dsecheck-viz.html` as `src/page-problems.js` counts them: DSE records that put a scholion on the page though the editions lack it (`unknownScholia`), plus scholia of the editions that no DSE record names, placed on the page of the *Iliad* line they comment on (`missingScholia`). The other problems that `hmt-mom-viz.html` adds (commentary index, invalid characters) are not DSE errors and do not exclude a page.

## Trimming scholia (step 2)

HMT indexes a scholion by one rectangle, which can overlap the area of the *Iliad* (the dashed rectangle) when the scholion wraps around it. `trimRoi` in `src/mep.js` takes the overlap away and cuts what is left into rectangles: a strip above the area and one below it, each as wide as the scholion's rectangle, and between them a strip on each side of the area. A scholion that starts above the *Iliad* and goes on beside it so becomes a wide rectangle above and a rectangle beside; one that starts beside and goes on below becomes a rectangle beside and a wide one below. Pieces thinner than 0.3% of the image are dropped; a rectangle that does not overlap the area is left alone. All the pieces of a scholion carry its passage, so hovering over one highlights all of them, with the *Iliad* lines it comments on, and hovering over a commented *Iliad* line highlights every piece of its scholia.

## Optional URL parameters

`?page=<page URN>` opens a page, if it is one of those offered.

## Data sources

The current HMT release (or one loaded from a file): the DSE relation set, the codex model (`codices`), the image catalog, the editions (to resolve ranges in the commentary index) and the commentary index (`src/iliad-scholia.js`, `src/roi-select.js`: `buildCommentaryLinks`, which now also has `iliadRefsOf` and `scholiaOf`).

## Implementation

`src/mep.js` (pure; tests in `test/mep.test.js`): `venetusA`, `isMainScholion`, `layoutRegions`, `analyzablePages`, `boundingRoi`, `formatRefs`. UI in `src/apps/mep/` (`index.html`, `style.css`, `app.js`).

## Notes

- `version.txt` needs an entry `mep.html` (the build refuses an app without one); I do not edit that file.
- The page list is computed with the same code as `hmt-mom-viz.html` (all checks over the whole release), so loading takes a few seconds longer than for the plain browsing apps.
