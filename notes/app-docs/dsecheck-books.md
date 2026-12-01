# dsecheck-books.html — Scholia without DSE records, by book

## Summary

The scholia of the textual editions that no DSE record names, grouped by the book of the *Iliad* they comment on, one book at a time. (The same list grouped by manuscript page is `dsecheck-paginated.html`.) Findings are warnings only.

## User options and display

- A row of 24 buttons, one per book, each with the number of scholia (grey when none), plus a "—" button for scholia with no book. **‹ Previous book** and **Next book ›** (or the `[` and `]` keys, PageUp and PageDown) step through the books.
- The chosen book lists its scholia as references, in groups by the scholia edition (interior, main, interlinear and so on). **Hover over** (or Tab to) a reference to read the scholion, with the *Iliad* passage it comments on.
- The book is the book of the *Iliad* passage the index says the scholion comments on (a scholion on 1.62 is under book 1), not the number in the scholion's own reference. A scholion that comments on passages of several books is listed under each; the count at the top is of distinct scholia. A scholion the index does not place (no entry, `UNKNOWN`, or a book outside 1-24) is under "no book"; `13.UNKNOWN` counts as book 13.
- **Manuscript pages with errors in book N** (not shown for "no book"): below the scholia, a chip for each manuscript page that has an error in that book — scholia without a DSE record, or DSE records for a line not in the text, on the page — hovering gives the counts.
- If the release has no DSE records every scholion is listed; if it has no commentary index every scholion is under "no book"; the page says so.

- **Code spans in texts:** text a release marks with backticks (Markdown `` `like this` ``) is shown in `<code class="md">` elements, without the backticks (passage text, scholia, snippets, tooltips and popovers; `src/code-spans.js`). A backtick with no partner in its passage is shown as it is. Copied text and CSV keep the Markdown as it is.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags.

- `book` — a number 1 to 24 opens that book; `none` opens the scholia the index does not place in a book. With no `book` (or a value that is not one of these) the page opens at the first book that has scholia.
- The address follows the book shown, and Back and Forward move between the books you looked at.

## Data sources

- `#!ctscatalog` and `#!ctsdata`: the editions; the scholia are the versions `tlg5026.<ms>.<hmt>` (a scholion's lemma and comment count as one passage; every exemplar's text is kept for display).
- `#!citerelationset`: the DSE (`urn:cite2:hmt:hmtdse.v1:all`), to see which scholia a record names (same comparison as dse-check: by version, any exemplar, subreferences ignored); and the index of scholia to *Iliad* passages (a relation set the `#!datamodels` block documents as following the commentary model, `urn:cite2:cite:datamodels.v1:commentarymodel`), to place each scholion in a book.
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched when the page opens; if that fails, a saved copy can be dropped on the page or chosen with the file picker.
- **A dropped release is carried to the apps its links open:** when you drop a release file on this app (or choose it with the file picker), its name appears in the header (*Release: name*) and the links to other apps open them with that release instead of the default one; each of them then does the same for its own links. This works for relative and GitHub Pages links alike and between local files, web servers and GitHub Pages, but only for a plain click: a middle or modifier click, or "open in a new tab" from the menu, opens the plain link and the other app loads the default release (or asks for a file). The release is passed from tab to tab with `postMessage`, nothing is stored, and the opening tab must stay open while the new tab loads (a reload of the new tab asks again, so it needs the opening tab open too). An app with no dropped release is not changed: its links open without an opener and the other app loads the default release as before. `src/release-share.js`.

## Output options

- Clicking a scholion's reference **copies its diplomatic text to the clipboard** (its first exemplar's text if it has no diplomatic one); the popover and the status line say so. Nothing is saved to a file.

## Links

- In "Manuscript pages with errors in book N", each page chip links to `codices.html?page=<page URN>`.
- **Relative links:** the addresses above are relative (`codices.html?…`), so the other app is found in the same folder or on the same site, from a file or a web server. The switch **Relative links** in the header (on by default) turns this off: the links then go to the apps on GitHub Pages (`https://neelsmith.github.io/hmt-apps/…`). The setting is remembered in the browser where it lets the page keep it (on a web server it is shared by the apps; opened from files, some browsers keep it per file) and links already on the screen change when it is switched. `src/app-links.js`.
