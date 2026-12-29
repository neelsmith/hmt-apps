# dsecheck-books.html — Scholia without DSE records, by book

## Summary

Version 0.1.4. Lists the scholia of the editions that no DSE record names, one book of the *Iliad* at a time. The book of a scholion is that of the *Iliad* passage the commentary index says it comments on (not the number in its own reference), and the manuscript pages with errors in each book are listed after its scholia. Findings are warnings only.

## User options and display

- **Manuscript** menu (shown when the release has more than one manuscript with scholia or errors): *All manuscripts* (the default) or one codex. With a manuscript chosen the report is limited to it: the scholia are those of the versions of scholia that belong to the manuscript, the pages with errors are only pages of that codex, and the numbers on the book buttons and the badge count the errors of the manuscript in each book (see below); the intro line counts the scholia. A version of scholia belongs to the codex whose pages the DSE records for its passages are on (the commonest, if several); a version with no DSE record belongs to the codex whose id begins its siglum (`msAint`, `msAil`, `msAim`, `msAext` and `msA` are all the Venetus A); a version that fits no codex is only in *All manuscripts*. Book buttons stay for all 24 books; the "no book" button stays only if the manuscript has such scholia.
- An intro line with the totals, and a row of numbered buttons for books 1–24, each with the number of scholia as a tooltip. The number on a button, and the badge in the heading, is the **number of errors in the book** (for the manuscript chosen): scholia without a DSE record, plus DSE records for *Iliad* lines of the book that the text does not have, plus DSE records for scholia of the book that the editions lack. The last two are those of the pages listed under the scholia, so the totals and the page list agree; the button's tooltip and the badge give the breakdown. A last button (—) stands for the scholia the index does not place in a book (no entry, or an entry such as UNKNOWN); it appears only when there are such scholia.
- **‹ Previous book** and **Next book ›** buttons (or `[` and `]`) move through the books the row has. The heading shows the book, with a badge counting its errors (green “OK, none” when the book has none), and a note says what the list is.
- The scholia are grouped by the text version they are in (for example the Venetus A main scholia), each group a folding heading with a count and a chip for each scholion reference. A scholion that comments on passages of several books is listed under each of them. A scholion's lemma and comment are one passage; subreferences are ignored.
- Hovering over or tabbing to a chip (one that has text) shows the scholion in a popover; clicking or pressing Enter copies its diplomatic text (the first available text if it has no diplomatic one), and the popover confirms it.
- For a numbered book, a section **Manuscript pages with errors in book N**: a chip for each page where scholia without a DSE record comment on lines of the book that the DSE puts on the page, where DSE records name lines of the book that are not in the text, or where DSE records name scholia that the editions do not have (such a scholion is put in the book of its own number, since the commentary index cannot place it; one with no book number is under the "no book" button). When several codices have such pages, the chip begins with the codex. Hovering over a chip says how many scholia and records are involved.
- Header menu **Diacritics**: how the extra diacritics `_` (macron), `^` (breve) and `+` (diaeresis) are shown in diplomatic texts shown in the popovers: **Unicode** (the default: combining characters), **ASCII** (as encoded) or **None** (left out); the choice is remembered in the browser.
- Text that a release marks with backticks is shown in `<code>` elements, without the backticks.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags.

- `ms` — the collection URN of a codex (`urn:cite2:hmt:msA.v1:`); anything else, or a codex not in the menu, means all manuscripts. The address follows the menu (Back returns to the previous choice).
- `book` — a number from 1 to 24, or `none` for the scholia that the index does not place in a book. Without it the app opens at the first book the list has. The address follows the book chosen (Back returns to the previous one).

## Data sources

- `#!citerelationset`: the commentary index (`urn:cite2:hmt:commentary.v1:all`) for the book of each scholion, and the DSE (`urn:cite2:hmt:hmtdse.v1:all`).
- `#!ctscatalog` and `#!ctsdata`: the editions of the scholia and of the *Iliad*, and the text of the chips.
- `#!datamodels`, `#!citecollections` and `#!citedata`: the codices and their pages (for the pages with errors).
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.
- A dropped or chosen release is named in the header (*Release: name*) and carried to the app the links open (plain clicks only).

## Output options

Clicking a chip copies the diplomatic text of the scholion to the clipboard. Nothing is saved to a file.

## Links

- Each page chip in the pages-with-errors section links to `manuscripts.html?page=<page URN>`, in a new tab.
- `hmt-mom.html` and `hmt-mom-archive.html` link here (page summaries).
- Links are relative by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The home and Docs links in the header are always absolute.
