# manuscripts.html — Manuscripts

## Summary

Version 0.5.0. Browses the manuscript pages of the codices in a release. Choose a codex to see its pages as a light box of thumbnails, open a page, and see the page image with a rectangle over each text passage the DSE indexes to it. Hovering over a rectangle shows the text of the passage; clicking copies it.

## User options and display

**Light box**

- **Codex** menu: each codex with its number of pages and of pages with indexed text.
- **Find**: keeps the pages whose name contains the text typed. **Only pages with indexed text** keeps the pages with at least one DSE region. **Size** slider: size of the thumbnails (90 to 320 pixels; it starts at the smallest, 90). A line says how many pages are shown.
- Each thumbnail has the page name and, if the page has indexed text, a badge with the number of indexed passages. If the first thumbnails all fail to load, a note says the image server may be unreachable.
- Choosing a thumbnail opens the page. The light box keeps its scroll position while a page is open.

**Page view**

- A bar with **← Pages** (or Esc), **‹** and **›** for the previous and next page of the codex (or `[` and `]`, PageUp and PageDown), the page title and URN, “N of M · codex”, and, when the release lists other images of the page (an illustration index), a link “N images”.
- Radio buttons **diplomatic** / **normalized**: which text is shown on hover and copied on click.
- A list of the **documents** on the page: each text version that has a region there (the *Iliad* of the Venetus A, each zone of its scholia, and so on), with its own colour, count of regions and a checkbox to show or hide its rectangles; **All** and **None** buttons; the list can be folded. The choice is kept from page to page.
- Image tools: **+** and **−** (or `+`, `-`), **Fit** (or `0`), drag to pan, scroll or pinch to zoom.
- **Hover** over a rectangle (a tap on a touch screen) to see a tooltip with the label and text of the passage or passages there (at most four, with “+ N more here”); long texts are cut.
- **Click** a rectangle (the topmost one, where several overlap): its URN and text are copied to the clipboard, and a message confirms it. The region is also *selected*: its border is drawn thick and yellow and its fill almost disappears, so the image shows through. Passages that go with it are marked with a thick dashed pink border: for an *Iliad* passage, the scholia indexed to it; for a scholion, the *Iliad* passage it comments on (found through the commentary index, in whichever version of the *Iliad* the index names). Marked regions show even if their layer is switched off. The message says how many were marked, or that none is indexed to it on this image (they may be on another page). Clicking another region moves the selection; clicking where there is no region clears it.
- **Option-click** (Alt-click) a region: opens its passage in a text browsing app in a new tab, with the passage URN as the app's `text` parameter. The app is chosen with the **Option-click opens** menu in the bar above the image: `physical-text.html` (the default), `all-scholia.html`, `editorial.html`, `scansion.html`, `metricalslot.html`; it starts as `physical-text.html`, and the choice is remembered in the browser where it allows. All of them read any text of a manuscript, so the chosen app is used for every passage (a scholion, say). A dropped release is carried to the app like any other link. Nothing is copied or selected.
- **Double-click** a region to open that region of the image, at full resolution, in a new tab (an image server request for the region in pixels at size `full`; the message gives its size). Double-clicking anywhere else still zooms in, and Shift-double-click zooms out.
- **Select** (or hold Shift and drag at any time) marks regions of interest on the image. A panel lists each region as the image URN with an `@x,y,w,h` extension (fractions of the image width and height), with **Copy**, remove, **Copy all** and **Clear all**; regions can be moved and resized with Select on. Regions are kept for each image while the page is open.
- A note under the image gives the page name, the number of indexed passages, and how many regions are on another image of the page and not shown.
- Header menu **Diacritics**: how the extra diacritics `_` (macron), `^` (breve) and `+` (diaeresis) are shown in diplomatic texts: **Unicode** (the default: combining characters U+0304, U+0306, U+0308), **ASCII** (as encoded) or **None** (left out); normalized texts are never changed. The choice is remembered in the browser.
- Text that a release marks with backticks is shown in `<code>` elements, without the backticks.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags. The address follows what is on the screen, so links, bookmarks and the Back button work. With no parameter the app opens at the light box with no codex chosen. When several parameters are given, the page to open is chosen in this order: `page`, then `image`, then `text`.

- `page` — a CITE2 URN: a codex URN (`urn:cite2:hmt:msA.v1:`) opens the light box of that codex; a page URN (`urn:cite2:hmt:msA.v1:12r`) opens that page. A value that names neither falls through to the other parameters.
- `image` — a CITE2 URN of an image: opens the page that has that image (if several, one the `text` is on, else the first). A region on the URN, `…@x,y,w,h`, is marked on the image and every document layer starts off. The address stays as given.
- `text` — a CTS URN of a passage (or the start of a range): opens the page the DSE puts it on. On its own, the address becomes `?page=<page URN>&text=<passage>`; the passage's own region stays visible and the other layers start off. Given with `page` or `image`, it marks that passage on the page.
- A value that matches nothing shows the light box with a message.

## Data sources

- `#!datamodels`, `#!citecollections`, `#!citedata`: the codices (collections that follow the codex model, `urn:cite2:hmt:datamodels.v1:codexmodel`) and their pages, with the image named for each page.
- `#!citerelationset`: the DSE (`urn:cite2:hmt:hmtdse.v1:all`), which gives each passage's region (`imageroi`) and page (`surface`); and, if the release has one, the illustration index (relation sets with `image|illustrated` columns, model `urn:cite2:cite:datamodels.v1:illustrationmodel`) for the “N images” link.
- Image collections (those that follow `urn:cite2:cite:datamodels.v1:imagemodel`): the catalog that an image must be in for its regions to be drawn.
- `#!ctscatalog` and `#!ctsdata`: the labels and text shown on hover and copied.
- `#!citerelationset`: also the commentary index (`urn:cite2:hmt:commentary.v1:all`, through the commentary model in `#!datamodels`), read the first time a region is clicked, to mark the scholia or *Iliad* passage that go with it.
- `#!citelibrary`: the release name in the status line.
- Images come from the project's IIIF image server (`http://www.homermultitext.org/iipsrv`, with `https` when the page is served over `https`): thumbnails, each image's size from its `info.json`, and the tiles of the viewer. They are not in the release, so the page images need network access even when the release was loaded from a file.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.
- A dropped or chosen release is named in the header (*Release: name*) and carried to the apps this one's links open (plain clicks only).

## Output options

- Clicking a region copies the passage URN and the text (in the diplomatic or normalized edition chosen) to the clipboard.
- The Select tool's panel copies the URN of a region (image URN plus `@x,y,w,h`), or every URN, one per line.
- Option-click on a region opens its passage in `physical-text.html`, `all-scholia.html`, `editorial.html`, `scansion.html` or `metricalslot.html` (`?text=<passage URN>`).
- Double-click on a region opens it at full resolution in a new browser tab (the image can be saved from there).
- Nothing is saved to a file.

## Links

- **N images:** the link beside the page count goes to `images.html?images=<comma-separated image URNs>`, the other images of the page, in a new tab.
- Linked from: `physical-text`, `editorial`, `all-scholia` and `text-image` (`page` under each page heading, `text` on line numbers and scholion headings); `multitext` (`text`); `abstract-text` (`text`); `stringsearch`, `stringcounter`, `lemmatizedsearch` and `propernamesearch` (the same page-view links); `propernames` and `charusage` (`text`, “in codex”); `dse-check`, `dsecheck-paginated`, `dsecheck-books` and `dsecheck-viz` (`page`); `hmt-mom` and `hmt-mom-archive` (`page`).
- Links are relative (`images.html?…`) by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The choice is remembered where the browser allows. The home and Docs links in the header are always absolute.

## Quire link

When a page is open and its manuscript has a quire analysis that puts the page in a sheet, the toolbar shows "Quire N" (before the diplomatic/normalized choice), linked to a quire app with `ms`, `quire` and `page` (so the page is highlighted there). The link goes to `quireanalysis.html` (which replaced `quires.html` and `quires-diagram.html`); the menu beside it chooses its display, **quire diagram** (default) or **quire, facing pages** (`view=pages`); the choice is remembered in the browser (`hmt-apps.codices.quire-app`). Pages with no sheet, and the light-table view, show nothing.

## Thumbnail labels

A "Label" menu above the light table chooses what each thumbnail is labelled with: **Caption** (the default: the page name, e.g. "folio 12, verso", as before) or **Iliad lines**: the range of *Iliad* lines indexed on the page (`iliadRange` in `src/quires.js`, from the DSE regions of the page; e.g. `1.26–1.50`, `1.600–2.40`, a single `1.7`), or "None" for a page with no indexed *Iliad* lines. The same choice is in `manuscripts.html`, `dsecheck-viz.html` and `hmt-mom-viz.html`; it only changes the label text (the Find box still searches page names).
