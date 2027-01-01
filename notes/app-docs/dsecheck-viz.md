# dsecheck-viz.html — DSE check, light table

## Summary

Version 0.1.1. A light table of the pages of a codex, shown as thumbnails of the page images, each marked by the number of DSE inconsistencies found on it (scholia that no DSE record names, and DSE records for scholia that the editions lack), so that pages with problems can be seen at a glance.

## User options and display

- A **Codex** menu, with the number of pages and of problems of each codex.
- **Find**: keeps the pages whose name contains the text typed. **Pages**: *All pages* (the default) or *Only pages with more than N inconsistencies*, with a slider for N (0 to the largest number on any page of the codex; it starts at 0, so the second choice then keeps the pages with at least one problem). Moving the slider chooses the second option; the number is shown in the label. Both reset when another codex is chosen. **Size**: size of the cells.
- The pages are shown in codex order as thumbnails of the page image (from the project's IIIF image server, so they need network access), each with the page name and a badge: the number of inconsistencies, a check mark if the page has indexed text and none, or 0 if it has no indexed text. A legend explains the badges. Hovering over a cell gives the details: scholia without a DSE record, and DSE records for a scholion not in the editions.
- If the thumbnails fail to load, the cells are shown without images.
- Clicking a cell opens the page in the manuscripts app (see Links).
- A summary line gives the number of pages shown and with problems. The app shows no passage text, so there is no **Diacritics** menu.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags.

- `codex` — a codex URN (`urn:cite2:hmt:msA.v1:`): the codex to show.
- `page` — a page URN, which selects the codex of that page; a codex URN here works like `codex`.
- Without either, the first codex is shown.

## Data sources

- `#!citerelationset`: the DSE (`urn:cite2:hmt:hmtdse.v1:all`).
- `#!ctscatalog` and `#!ctsdata`: the editions of the scholia that the records are compared with.
- `#!datamodels`, `#!citecollections` and `#!citedata`: the codices and their pages, and the image collections that give each page's image. Thumbnails come from the project's IIIF image server (`http://www.homermultitext.org/iipsrv`, `https` when the page is).
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.
- A dropped or chosen release is named in the header (*Release: name*) and carried to the app the cells open (plain clicks).

## Output options

None.

## Links

- A cell opens `manuscripts.html?page=<page URN>`, through the app-opening routine that carries a dropped release along.
- No app links to this one.
- Links are relative by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The home and Docs links in the header are always absolute.

## Thumbnail labels

A "Label" menu above the light table chooses what each thumbnail is labelled with: **Caption** (the default: the page name, e.g. "folio 12, verso", as before) or **Iliad lines**: the range of *Iliad* lines indexed on the page (`iliadRange` in `src/quires.js`, from the DSE regions of the page; e.g. `1.26–1.50`, `1.600–2.40`, a single `1.7`), or "None" for a page with no indexed *Iliad* lines. The same choice is in `manuscripts.html`, `dsecheck-viz.html` and `hmt-mom-viz.html`; it only changes the label text (the Find box still searches page names).
