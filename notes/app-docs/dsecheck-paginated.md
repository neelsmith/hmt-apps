# dsecheck-paginated.html — Scholia without DSE records, by manuscript page

One manuscript page at a time, with two kinds of finding: (1) the scholia of the textual editions that no DSE record names and that comment on *Iliad* lines the DSE puts on the page; (2) the DSE records that put a scholion on the page though the editions do not have that scholion. (The same list grouped by book of the *Iliad* is `dsecheck-books.html`.)

## Data blocks used

- `#!ctscatalog` and `#!ctsdata`: the editions; scholia are the versions `tlg5026.<ms>.<hmt>` (lemma and comment of a scholion count as one passage).
- `#!citerelationset`, the DSE (`urn:cite2:hmt:hmtdse.v1:all`): which scholia a record names (as in dse-check), and the `surface` of the record for each *Iliad* line.
- `#!citerelationset`, the commentary index (commentary model `urn:cite2:cite:datamodels.v1:commentarymodel`): the *Iliad* line(s) each scholion comments on.
- `#!datamodels` + `#!citedata` (codex model): the order and labels of the pages.
- `#!citelibrary`: release name in the status line. The release is fetched when the page opens; a saved copy can be dropped on the page instead.

## How a page is found

The scholion's *Iliad* passage (from the index) is looked up among the DSE records for *Iliad* passages **in the same edition of the *Iliad*** (version URN plus reference); the record's surface is the page. For a range, both ends are looked up. A scholion on lines of several pages is listed under each. A scholion none of whose lines has a DSE record (or that the index does not place) is under "No page".

## The second kind: DSE records for scholia not in the editions

A DSE record for a passage of a scholia version (`tlg5026.<ms>.<hmt>`, a version the release has a text of) whose reference is not in that text (the same check as dse-check's "not in the text") is listed on the page named by the record's `surface`; a record with no surface goes under "No page". The lemma and comment records of one scholion count as one entry (with its records listed in the popover). They are shown dashed. Hover shows the record(s) (row, passage URN, image and region); click copies the passage URN(s). *Iliad* lines the text lacks are not part of this check (see dse-check).

## Optional parameters

- `page` — a surface URN (`urn:cite2:hmt:msA.v1:12r`) or its id (`12r`), or `none` for "No page". Without it the first page that has scholia opens. The address follows the page shown; Back and Forward work.

## Output options

- Clicking a reference copies the scholion's diplomatic text to the clipboard (first exemplar's text if none is diplomatic). Nothing is saved to a file.

## User options and display

- A menu of the pages that have either kind of finding, each with its counts (scholia without a DSE record, then, after `+`, DSE records without a scholion; the codex is named when the pages are in more than one codex), in codex order, "No page" last; **‹ Previous page** / **Next page ›** (or `[` and `]`, PageUp/PageDown) step through them. Pages with no such scholia are not listed.
- Within a page, each kind has its own section, and the scholia are grouped by edition (interior, main, and so on). Hover over (or Tab to) a reference to read the scholion and the *Iliad* passage it comments on.
- Findings are warnings only: no DSE records means every scholion is listed under "No page"; no commentary index puts everything under "No page" too; the page says so.

The page label in the heading ("Scholia on 12r") links to `codices.html?page=<page URN>` on GitHub Pages.
