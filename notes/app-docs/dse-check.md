# dse-check.html — DSE check

## Summary

Version 0.2.3. Summarizes the inconsistencies between the DSE records of a release (`passage|imageroi|surface`) and the rest of the release: text passages with no DSE record, DSE records for passages that are not in the editions, DSE records for images that are not in the image catalog, and pages of a codex that no record names. Findings are warnings only.

## User options and display

- A summary line for each manuscript at the top, and an introductory line with the totals.
- **Download report as CSV** (see Output options).
- **By text**: a table grouped by the codex whose pages the texts' DSE records name, with a line of totals for each group and a row per text: *Text passages*, *DSE records*, *Missing from DSE*, *Not in text*.
- **By codex**: *Pages*, *Pages with DSE records*, *Pages without* and *Runs without* (runs of consecutive pages that no record names).
- **Pages with DSE problems, by book of the *Iliad***: a table of the pages with problems in each book, per manuscript, each page a link to the manuscripts app.
- Four groups of findings, each with a count badge (“OK, none” when clean) and folding lists, in steps of 200 (**Show more**):
  1. **Text passage missing from DSE**: passages of the textual editions that no DSE record names, by codex and text, as chips of passage references.
  2. **DSE record for text passage not in textual editions**: the record's row number, image and region, and surface, including records whose passage is not a CTS passage URN at all.
  3. **Reference to image not in catalog**: the image (or collection) that is missing, with the records that cite it.
  4. **Codex pages without DSE records**: the runs of pages, in codex order, with the page where each run begins and ends.
- Hovering or tabbing to a passage chip shows its text in a popover; clicking or pressing Enter copies its diplomatic text (the first available text if it has none), and the popover confirms it.
- How passages are compared: by version, so a line counts as in the DSE if any record names it in either exemplar; a scholion's lemma and comment are one passage; subreferences (`1.1@word`) are ignored. A codex page counts as covered if any record names it as its surface.
- Header menu **Diacritics**: how the extra diacritics `_` (macron), `^` (breve) and `+` (diaeresis) are shown in diplomatic texts shown in the popovers: **Unicode** (the default: combining characters U+0304, U+0306, U+0308), **ASCII** (as encoded) or **None** (left out); normalized texts are never changed. The choice is remembered in the browser.
- Text that a release marks with backticks is shown in `<code>` elements, without the backticks.

## Optional URL parameters

None.

## Data sources

- `#!citerelationset`: the DSE (`urn:cite2:hmt:hmtdse.v1:all`).
- `#!ctscatalog` and `#!ctsdata`: the text passages the records are checked against, and the labels of the texts.
- Image collections (those that follow `urn:cite2:cite:datamodels.v1:imagemodel` in `#!datamodels`, `#!citecollections`, `#!citedata`): the image catalog.
- `#!datamodels`, `#!citecollections` and `#!citedata`: the codices and their pages.
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.
- A dropped or chosen release is named in the header (*Release: name*) and carried to the apps this one's links open (plain clicks only).

## Output options

- **Download report as CSV** saves `dse-check.csv`, a line per inconsistency, with the columns `group`, `version`, `passage`, `image`, `surface`, `detail`. The `group` values are *text passage missing from DSE*, *DSE record for text passage not in textual editions*, *reference to image not in catalog* and *codex page without DSE record*. For a codex page, `version` holds the codex and `surface` the first page of the run.
- Clicking a passage chip copies its diplomatic text to the clipboard.

## Links

- **Pages by book of the *Iliad*:** each page name links to `manuscripts.html?page=<page URN>`, in a new tab.
- **Image references** in the records of the second group link to `images.html?image=<image URN with region>`, in a new tab; the images app marks the region.
- No other app links to this one.
- Links are relative (`manuscripts.html?…`) by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The choice is remembered where the browser allows. The home and Docs links in the header are always absolute.
