# dsecheck-paginated.html — Scholia and the DSE, by manuscript page

## Summary

Version 0.1.4. Shows one manuscript page at a time with two kinds of DSE problems: scholia of the editions that no DSE record names but that comment on *Iliad* lines the DSE puts on the page, and DSE records that put a scholion on the page although the editions do not have that passage. Findings are warnings only.

## User options and display

- An intro line with the totals, a **Page** menu (the pages with problems in all the codices of the release, and a last choice for scholia whose *Iliad* line has no DSE record) and **‹ Previous page** and **Next page ›** buttons (or `[` and `]`).
- The heading is “Scholia on” and the page name (a link, see Links), or “Scholia with no page”, with a badge counting its scholia without a DSE record and DSE records without a scholion; a note says what the lists are.
- Groups of chips, grouped by text version: scholia without a DSE record (the page is the one where the DSE puts the *Iliad* line the index says the scholion comments on, not where the scholion is written; a scholion on lines of several pages is listed under each), and DSE records for a scholion the editions lack, shown as dashed chips.
- Hovering over or tabbing to a chip shows the text of the scholion in a popover. Clicking or pressing Enter on a scholion chip copies its diplomatic text (the first available text if it has none); on a dashed chip it copies the passage URN of the DSE record. The popover confirms the copy.
- Header menu **Diacritics**: how the extra diacritics `_` (macron), `^` (breve) and `+` (diaeresis) are shown in diplomatic texts shown in the popovers: **Unicode** (the default: combining characters), **ASCII** (as encoded) or **None** (left out); the choice is remembered in the browser.
- Text that a release marks with backticks is shown in `<code>` elements, without the backticks.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags.

- `page` — a page URN (`urn:cite2:hmt:msA.v1:12r`), or the page's identifier (`12r`), or `none` for the scholia whose *Iliad* line has no DSE record. A page with no problems is shown as clean; without the parameter the first page of the list is shown. The address follows the page chosen.

## Data sources

- `#!citerelationset`: the DSE (`urn:cite2:hmt:hmtdse.v1:all`) and the commentary index (`urn:cite2:hmt:commentary.v1:all`).
- `#!ctscatalog` and `#!ctsdata`: the editions of the scholia and of the *Iliad*, and the text of the chips.
- `#!datamodels`, `#!citecollections` and `#!citedata`: the codices and their pages.
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.
- A dropped or chosen release is named in the header (*Release: name*) and carried to the app the links open (plain clicks only).

## Output options

Clicking a chip copies the diplomatic text of a scholion, or the passage URN of a dashed chip, to the clipboard. Nothing is saved to a file.

## Links

- The page name in the heading (“Scholia on 12r”) links to `manuscripts.html?page=<page URN>`, in a new tab.
- `hmt-mom.html` and `hmt-mom-archive.html` link here with `page=<page URN>`.
- Links are relative by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The home and Docs links in the header are always absolute.
