# dse-check.html — DSE check

## Summary

The relational inconsistencies of the DSE records of a release, and the runs of codex pages that no DSE record covers. Findings are warnings only.

## User options and display

- Two summary tables: **By text** (passages, DSE records, passages missing from the DSE, records not in the text) and **By codex** (pages, pages with DSE records, pages without, runs of pages without).
- **By text** is in subgroups, one per codex, each with a heading line giving the totals of its texts; the texts follow, indented. A text belongs to the codex whose pages most of its DSE records name as their surface; a text with no records goes to the codex whose name (without "manuscript") its label contains (e.g. "Venetus B"); the rest are last, under "Texts with no DSE records naming a codex page". Codices are in the order of the "By codex" table. (`checkDse` gives each version `codex` and `codexLabel`.)
- Four groups, each with a count badge, each folding open to a list (200 at a time, with a "show more" button):
  1. **Text passage missing from DSE** — grouped by codex like the table: a heading per codex (with its number of passages) and, under it, the texts of that codex that have passages missing, each folding up. Only texts with missing passages appear. Hovering or focusing (Tab) a passage reference opens a popover with the passage's text in every exemplar that has it (diplomatic and normalized, labelled); Escape closes it. Passages with no text have no popover. Clicking a reference (or Enter/Space) copies the passage's diplomatic text (the first exemplar with text if there is no diplomatic one); the popover and status line confirm the copy, or say it failed.
  2. **DSE record for text passage not in textual editions** — grouped by codex the same way (a heading per codex with its record count, the texts with such records under it); records whose passage is not a text passage at all (no usable CTS URN) follow, under the heading "Records with no passage of a text".
  3. **Reference to image not in catalog** — not grouped.
  4. **Codex pages without DSE records** — for each codex, the pages are taken in codex order, and a page counts as covered if any DSE record names it as its surface. The pages that are not covered are reported as runs of consecutive pages (e.g. *inside front cover to folio 11, verso (25 pages)*, then *folio 211, verso*). A codex that no record mentions at all is reported as a single run and flagged. A DSE surface that is not a page of the codex (such as `211v1` of the Venetus A) is ignored here.
- **Pages with DSE problems, by book of the *Iliad*:** a table below "By codex": a row for each book that has any, a column for each *Iliad* version with DSE records for lines that are not in the textual edition (group 2). Each cell lists the pages those records name as surface, in codex order, consecutive pages joined (`12r–13v`); hover for the number of records. Records whose passage is not a numbered line of books 1–24 are counted in a note under the table.

- **Code spans in texts:** text a release marks with backticks (Markdown `` `like this` ``) is shown in `<code class="md">` elements, without the backticks (passage text, scholia, snippets, tooltips and popovers; `src/code-spans.js`). A backtick with no partner in its passage is shown as it is. Copied text and CSV keep the Markdown as it is.

## Optional URL parameters

None.

## Data sources

- `#!citerelationset`: the DSE (`urn:cite2:hmt:hmtdse.v1:all`, `passage|imageroi|surface`).
- `#!ctscatalog` and `#!ctsdata`: the passages of the editions, to compare with the DSE.
- `#!datamodels`, `#!citecollections` and `#!citedata`: the image collections, to check image references; and the codices (collections of the codex model: their pages in sequence), to find the pages no DSE record names as its surface.
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched when the page opens; if that fails, a saved copy can be dropped on the page or chosen with the file picker.
- **A dropped release is carried to the apps its links open:** when you drop a release file on this app (or choose it with the file picker), its name appears in the header (*Release: name*) and the links to other apps open them with that release instead of the default one; each of them then does the same for its own links. This works for relative and GitHub Pages links alike and between local files, web servers and GitHub Pages, but only for a plain click: a middle or modifier click, or "open in a new tab" from the menu, opens the plain link and the other app loads the default release (or asks for a file). The release is passed from tab to tab with `postMessage`, nothing is stored, and the opening tab must stay open while the new tab loads (a reload of the new tab asks again, so it needs the opening tab open too). An app with no dropped release is not changed: its links open without an opener and the other app loads the default release as before. `src/release-share.js`.

## Output options

- **Download report as CSV** of all findings (`dse-check.csv`), one line per finding with a group name; a codex page run is a line in the group `codex page without DSE record` (the codex in the version column, the first page of the run in the surface column, and the run described in the detail column).
- Clicking a passage reference in group 1 copies its text (above).

## Links

- **Pages in the by-book table:** each page links to `codices.html?page=<page's full CITE2 URN>` (for a range, each end links to its own page).
- **Group 2 images:** the image of each record links to `images.html?image=<image reference as written>`, region included, so the images app opens that image with the region highlighted. (The image references of "Reference to image not in catalog" are not linked: those images are not in the catalog.)
- **Relative links:** the addresses above are relative (`codices.html?…`), so the other app is found in the same folder or on the same site, from a file or a web server. The switch **Relative links** in the header (on by default) turns this off: the links then go to the apps on GitHub Pages (`https://neelsmith.github.io/hmt-apps/…`). The setting is remembered in the browser where it lets the page keep it (on a web server it is shared by the apps; opened from files, some browsers keep it per file) and links already on the screen change when it is switched. `src/app-links.js`.
