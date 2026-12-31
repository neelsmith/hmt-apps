# hmt-mom-viz.html — MOM light table

## Summary

Version 0.1.1. A light table of the pages of a codex in the current release of the HMT archive, shown as thumbnails of the page images, each page marked with the number of problems found by the MOM checks: DSE inconsistencies, DSE records for *Iliad* lines the text lacks, problems of the commentary index, and characters outside the valid set.

## User options and display

- A **Codex** menu, with the number of pages and of problems in each codex; **Find**, **Only pages with problems** and **Size** controls, as in `dsecheck-viz.html`.
- The pages are shown in codex order as thumbnails of the page image (from the project's IIIF image server, so they need network access), each with the page name and a badge: the total number of problems, a check mark if the page has indexed text and no problems, or 0 if it has no indexed text (a page no DSE record names, a cover for instance, counts 0). Hovering over a cell breaks the total down: DSE inconsistencies (scholia no DSE record names; DSE records for scholia the editions lack), DSE records for an *Iliad* line the text lacks, commentary problems (scholia the index does not name; index entries for scholia the editions lack; scholia indexed to an *Iliad* passage on another page; index entries whose *Iliad* passage cannot be found) and invalid characters (in the diplomatic and normalized texts on the page; a character invalid in both counts in each). Index entries of a scholion with no DSE record cannot be placed on a page and are not counted. The total of a codex equals the sum of Character set usage, Commentary check and DSE check by book for it, as `errors-by-ms.html` shows.
- Clicking a cell opens the page in `hmt-mom-archive.html`.
- A summary line gives the totals. No passage text is shown, so there is no **Diacritics** menu.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags.

- `codex` — a codex URN: the codex to show.
- `page` — a page URN, selecting its codex (a codex URN here works like `codex`).
- Without either, the first codex is shown.

## Data sources

- `#!citerelationset`: the DSE (`urn:cite2:hmt:hmtdse.v1:all`) and the commentary index (`urn:cite2:hmt:commentary.v1:all`).
- `#!ctscatalog` and `#!ctsdata`: the editions whose passages are checked, including the characters (valid set from `src/valid-chars.js`).
- `#!datamodels`, `#!citecollections` and `#!citedata`: the codices and their pages, and the image collections that give each page's image. Thumbnails come from the project's IIIF image server (`http://www.homermultitext.org/iipsrv`, `https` when the page is).
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.
- A dropped or chosen release is named in the header (*Release: name*) and carried to the app the cells open (plain clicks).

## Output options

None.

## Links

- A cell opens `hmt-mom-archive.html?page=<page URN>`, through the app-opening routine that carries a dropped release along.
- `hmt-mom.html` and `hmt-mom-archive.html` link here (page summaries).
- Links are relative by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The home and Docs links in the header are always absolute.

## Thumbnail labels

A "Label" menu above the light table chooses what each thumbnail is labelled with: **Caption** (the default: the page name, e.g. "folio 12, verso", as before) or **Iliad lines**: the range of *Iliad* lines indexed on the page (`iliadRange` in `src/quires.js`, from the DSE regions of the page; e.g. `1.26–1.50`, `1.600–2.40`, a single `1.7`), or "None" for a page with no indexed *Iliad* lines. The same choice is in `manuscripts.html`, `dsecheck-viz.html` and `hmt-mom-viz.html`; it only changes the label text (the Find box still searches page names).
