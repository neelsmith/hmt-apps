# Hexameter grid (hexametergrid-archive.html)

Session of 2026-12-16. New app that scans the meter of the diplomatic *Iliad* of a manuscript in the published release and gives an editable, paged grid with a `|`-delimited `.cex` download and sorting by column header. Documented in `notes/app-docs/hexametergrid-archive.md`.

## Where

- `src/hexameter.js`: `Hexameter` is the analyzer of `scratch/hexameter-scansion.html`, copied unchanged (same rules, same results) except that a reading also has `layout` (pattern and syllables of each of the six feet, and the caesura as a code). Below it, the row-making and file functions: `HEXAMETER_COLUMNS`, `scanPassage`, `scannedUrn`, `cleanScanText`, `defaultAccepted`, `hexameterRefs`, `hexameterCex`, `filterScanRows`. The filter reuses `resolveRange` of `iliad-scholia.js`, so `1`, `1.1`, `1.1-1.10`, `1.1-10` and `1-3` all work.
- `src/apps/hexametergrid-archive/index.html` and `app.js`.
- `test/hexameter.test.js`: the first five lines against the sample `scratch/hexameter-scansion.tsv`, `hexameterCex`, `filterScanRows` and `sortScanRows`, and (if `scratch/hmt-current.cex` is there) structural checks on all of the Venetus A.
- `version.txt` needs a line, `hexametergrid-archive.html  0.1.0`; the build refuses an app with none.

## Decisions to know about

- **Caesura code.** The caesura is the one the analyzer finds (the first word break in the third foot or later that is inside a foot, not at its end). The code is the foot, a dot, and the syllable of the foot that carries the word break: `3.1` for *Iliad* 1.1. Checked against the five lines of the sample file.
- **What is scanned.** The quantity marks `_ ^ +` of the diplomatic text are removed (an underscore between vowels would otherwise be read as a word break) and runs of white space made one space. The `text` column shows this cleaned text. Backticks and other punctuation are left in; they do not affect the scansion.
- **Failures** are rows too: `result` is `0/0`, `status` says why (`no scansion`, `blank`), the foot, syllable and caesura cells are empty and `accepted` is false. In the Venetus A, 346 lines (of 15,639) have no scansion (about 2%), 7 are blank and 437 have two readings (about 3%); 15,069 are accepted by default. I looked at a dozen of the `no scansion` lines: they are the manuscript's own spellings and punctuation that the rules do not fit; I did not study them further. Their cells can be filled by hand.
- **Lines that are scanned:** every reference of the diplomatic text except the titles of books (`1.title`). References like `6.386del`, `12.218b` and `18.604_605` are scanned as lines.
- **Edits** live in memory only; the browser warns before leaving the page with edits.
- Correption and synizesis are always allowed (the two checkboxes of the scratch page were not carried over).

## Not done

- Edits are not saved between visits, and nothing is written back to a release.
- The app has no URL parameters.

## Passage order (Neil's rule, 2026-12-16)

The passage reference in a URN is an arbitrary string. That *Iliad* references look sequential (1.1, then 1.2) is an accident and is never to be used for ordering. Order comes only from the order of the text in the release: `scan` keeps each row's position (`order`), "Original order" and the third header click restore it from there, and the passage filter (`filterScanRows`) takes a range as the stretch of the text between the positions of its two ends, in whichever order the manuscript has them (`1.2` before `1.1` is possible), and a single book as the rows with that book prefix. It uses `splitReference`, `endCandidates` and `bookBounds` from `iliad-scholia.js` (the last two are now exported) but no longer `resolveRange`, which refuses a range whose end comes before its start in the text; the text apps still use `resolveRange` and have that limit. Sorting the `urn` or `text` columns is only a column sort.

## Shared grid and reconcilescansion.html (2026-12-16)

- The table of `hexametergrid-archive.html` (paging, filter, sorting, editing, downloads) moved to `src/scan-grid.js` (`createScanGrid({unit})` returning `load(rows, {label, lines, fileBase})`, `clear()` and `dirty`) and `src/scan-grid.css`; the page keeps the markup (same ids) and the scanning. `hexametergrid-archive.html` behaves as before (headless-browser run repeated).
- `reconcilescansion.html` (`src/apps/reconcilescansion/`) uses the same grid after `parseScanCex` and `mergeScansions` (`src/scan-merge.js`, tests in `test/scan-merge.test.js`). Rules and the order of the result are in `notes/app-docs/reconcilescansion.md`. Decision not covered by the spec: old `accepted` false with new true and the same analysis keeps the old rows (the old decision wins).
- Needs `reconcilescansion.html  0.1.0` in `version.txt` (user-owned) before `npm run build` and `test/build.test.js` will accept the app.

Revision (14:30): rule 2b added to the merge: same text and same syllables/meter but a different caesura keeps an old row if `accepted` is true and takes the new row otherwise, reading by reading. `caesura` is no longer part of the analysis that decides rule 2c (replace).

## `texturn` and the collection URN (2026-12-17)

- The text URN column is now `texturn` (`HEXAMETER_COLUMNS`). The file written by the grid has a first column `urn`: `{collection URN}{id}`, made by `hexameterCex(rows, collection, allRows)` from `citeIdentifiers(allRows)` (a number per distinct `texturn` in row order; `a`, `b`, … after it when a passage has several rows; `z` then `aa`). Helpers: `scanMsId`, `defaultCollectionUrn`, `isCollectionUrn`.
- The grid has a Collection URN box (`#collection`, `#collection-msg`), default `urn:cite2:hmt:{MS}-scansion.v1:`; load() takes `collection`. Downloading with an invalid value shows a message instead.
- `parseScanCex` reads the new header (optional `urn` kept only to find the collection, via `collectionOfRows`) and old files whose `urn` held the text URN. Merging is keyed on `texturn`.
- Decision not specified: the `urn` column is first in the file (the table does not show it).
