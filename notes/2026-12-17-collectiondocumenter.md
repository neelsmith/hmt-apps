# collectiondocumenter.html (2026-12-17)

New app `src/apps/collectiondocumenter/` with its logic in `src/cite-docs.js` (`parseCitedata`, `guessCollection`, `guessType`, `propertyUrn`, `documentationCex`, URN checks) and tests in `test/cite-docs.test.js`. Docs: `notes/app-docs/collectiondocumenter.md`.

Decisions not in the request:
- Property type is preset from the values (number / boolean / string), not left blank.
- Labelling and ordering properties are menus of the documented properties (the CLAUDE.md consistency check: they must be documented), not free text.
- The property URN, collection URN and model collection cells are read-only; they follow the collection URN box.
- A blank line separates the blocks; none at the start of the file. `#!citedata`, if included, comes after `#!citeproperties`.
- The file name is the collection part of the URN plus `.cex`.
- Needs `collectiondocumenter.html` in `version.txt` (the user's file already has it).

Checked in headless Chrome (`file://`) with the Burney 86 example: the guess, the property URNs, following a changed collection URN, the download with and without `#!citedata`, and the disabled download for an invalid URN.

## archive.html: scansions (2026-12-17)

`assembleArchive` (src/archive.js) now adds a 16th part after the relation sets: for each `scansion/FILE.cex` (file-name order), the text of `scansion/headers/FILE-header.cex`, a blank line, `#!citedata`, then the data file. Assumes `scansion/` is inside the `archive` directory (so it works with the repository root chosen too). Unpaired files are left out (data without header) or ignored (header without data), with warnings; no scansion files means no part 16 and a warning. A leading `#!citedata` in a data file is not repeated. Tests in `test/archive.test.js`; docs in `notes/app-docs/archive.md`. `version.txt` (user's) has not been bumped for archive.html.

## scansion.html (2026-12-17)

New page `src/apps/scansion/` (index.html, style.css) over the shared `src/apps/physical-text/app.js` with `<body data-scansion="true">`. `fillScan` in that file shows an accepted scansion in place of the text of an Iliad line (page view `fillText` and the loose-lines `renderPassage`). New modules: `src/scansion-data.js` (`scansionRecords`, `recordScansText`, `recordReading`, `caesuraIndexOf`; tests in `test/scansion-data.test.js`) and `src/scan-view.js` + `src/scan-view.css` (`renderScannedLine`), which `hexametergrid.html` now uses too (its classes are `sc-*`). `hexameter.js` gained `readingDisplay`, and its `isCollectionUrn` is now `isScanCollectionUrn` (it clashed with `hmt-release.js` when both are inlined). Docs: `notes/app-docs/scansion.md`.

Decisions not in the request: scanned only in the NORMALIZED edition (corrected 09:27: the scansions were made on the normalized text; the first version had diplomatic); the page keeps physical-text's default edition; red dotted underline for no accepted scansion, amber for a scansion of different text; the record's syllables are matched to a fresh scansion of its text because the `syll` columns alone cannot say where a syllable that contains a space begins; caesura not marked; book titles not marked; no marking at all if the release has no accepted scansions. No published release has a scansion collection yet, so it was checked with `scratch/scan-test-release.cex` (hmt-current plus eight synthetic records), made by `scratch/mk-scan-release.mjs`.
