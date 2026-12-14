# coverage.html — Editorial coverage

## Summary

Version 0.3.2. Shows how much of the *Iliad* and its scholia the Homer Multitext has edited, and how much of each manuscript has DSE records, from the texts and the DSE records of a release. Nothing is entered; the page is a report.

## User options and display

The page has five sections, each with a short description and a hover tooltip on every bar or cell:

1. **Edited lines of the *Iliad*, by book**: a bar chart of the lines that have text, in books 1–24, with a series for each *Iliad* version that has text. A line counts if its passage (`book.line`) has text in either the diplomatic or the normalized edition; book titles are not counted. A legend and a **Data table** (a folding table of the numbers) go with it.
2. **Edited scholia, by book**: the same, for numbered scholia (`book.scholion`) with a lemma or comment in either edition; all the groups of scholia of a manuscript (for the Venetus A: main, interior, exterior, interlinear, intermarginal and others) are added together.
3. **Edited pages of each manuscript, by book of the *Iliad***: a table with a row per book and a column per manuscript with edited lines. A cell runs from the first to the last page named as surface by DSE records whose passage is an edited line of that book (in the codex's order); a hover tooltip gives the number of lines and pages, gaps in between, and lines with no DSE page. A cell says “no page” if none of the book's edited lines has a DSE record on a page of the codex, and “—” if the book has no edited lines.
4. **Pages with DSE records, by manuscript**: a bar chart of the distinct pages that appear in at least one DSE record (whatever text the record is for), with a data table.
5. **Share of each codex with DSE records**: pages with DSE records as a percentage of all pages of the codex, with a data table.

Only manuscripts with edited lines, and codices with at least one page in a DSE record, are shown. Warnings (for instance, a release with no DSE) appear at the top. The charts are redrawn when the window is resized. Findings are warnings only.

## Optional URL parameters

None.

## Data sources

- `#!ctscatalog` and `#!ctsdata`: the *Iliad* and scholia editions that are counted, and their labels.
- `#!citerelationset`: the DSE (`urn:cite2:hmt:hmtdse.v1:all`), for the pages with records.
- `#!datamodels`, `#!citecollections` and `#!citedata`: the codices and their pages.
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.
- A dropped or chosen release is named in the header (*Release: name*).

## Output options

None on the page beyond the folding data tables, which can be selected and copied.

## Links

None to other apps, and no app links to it. The header has links to the home page of the apps and to this app's documentation, both absolute; there is no **Relative links** switch.
