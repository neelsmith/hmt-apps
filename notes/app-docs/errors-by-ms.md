# errors-by-ms.html — Errors by manuscript

## Summary

Version 0.1.0. A table of the error counts that the Page summaries of `hmt-mom.html` and `hmt-mom-archive.html` give for a codex, with a column for each manuscript of the release that has edited text. A manuscript has edited text if some DSE record puts a passage of the texts of the release on one of its pages; in the 2026f release these are Venetus A and Escorial Y. The counts come from `src/mom-summary.js`, which `hmt-mom.html` also uses for its two whole-release checks.

## User options and display

- Rows: **MOM light table**, **Character set usage**, **Commentary check**, **DSE check by book**; then a **Total** row. Each column is headed with the manuscript name and "N pages (X with edited text)": its pages, and those a DSE record puts a passage of the texts on.
- Each count is a link to the app that reports it; a count of 0 is shown in green.
- **Total** is the sum of Character set usage, Commentary check and DSE check by book. It equals the MOM light table, which counts the same errors page by page, so the light table row is dimmed and not added again. A test on the real release checks that the two agree.
- The counts for a manuscript are for its pages: light table, the problems on them; Character set usage, the invalid characters in the texts on them; Commentary check, the findings of the commentary check on them (scholia the index does not name, names that are not in the editions, passages on another page, entries that cannot be resolved); DSE check by book, the scholia without a DSE record that comment on lines on them, plus the DSE records on them for lines the text lacks, plus the scholia on them that DSE records name but the editions lack (a scholion on lines of several pages counts on each page).

## Optional URL parameters

None.

## Data sources

- `#!citerelationset`: the DSE (`urn:cite2:hmt:hmtdse.v1:all`) and the commentary index (`urn:cite2:hmt:commentary.v1:all`).
- `#!ctscatalog` and `#!ctsdata`: the editions, for the manuscripts with edited text, the invalid characters and the scholia.
- `#!datamodels`, `#!citecollections` and `#!citedata`: the codices and their pages.
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.

## Output options

None; nothing is saved to a file.

## Links

- Light table: `hmt-mom-viz.html?codex=<codex URN>`; Character set usage: `charusage.html?page=<codex URN>`; Commentary check: `commentary-check.html?page=<codex URN>`, all limited to the manuscript.
- The row label **DSE check by book** links to `dsecheck-viz.html` (the DSE check light table, where a codex is chosen); the counts in that row still link to `dsecheck-books.html`.
- DSE check by book: `dsecheck-books.html`, which covers the whole release and takes no page or codex, so only the count is limited to the manuscript.
- Links are relative by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The home and Docs links in the header are always absolute.
