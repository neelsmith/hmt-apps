# commentary-check.html — Commentary check

## Summary

Version 0.2.1. Checks the index of scholia to the *Iliad* passages they comment on (the commentary index) against the editions of the scholia and the DSE records of a release, and reports the gaps as charts and lists. Findings are warnings only.

## User options and display

- A scope line (when the address limits the check) says which pages are checked, with a **Check the whole release** button.
- **Download findings as CSV** (see Output options).
- **By group of scholia**: a table with a row per group of scholia (for the Venetus A: main, interior, exterior, interlinear, intermarginal and so on), giving its manuscript and the number of scholia in the editions, in the index, not indexed, not in the editions, and indexed to an *Iliad* passage on another page.
- Four sections, each with a one-line description and an *n* findings badge (green “none” when clean):
  - **Scholia not indexed to an *Iliad* passage**: scholia in the editions that the index does not name, as a bar chart by book of the *Iliad* (a series per manuscript) and, below, a folding list per group with the scholion references;
  - **Index entries for scholia that are not in the editions**: a chart by book and a list of `scholion → Iliad passage`;
  - **Scholia not on the same page as the *Iliad* passage they are indexed to**: a table per group (scholion, *Iliad* passage, scholion page, *Iliad* page), and a count of how many entries could and could not be compared by page;
  - **Index entries whose *Iliad* passage cannot be found**: a table of scholion, passage and problem.
- Long lists are shown 200 at a time (**Show more**); a scoped check with few findings shows its lists open.
- A scholion is a `book.scholion` reference in an edition of the scholia, whether or not it has text (lemma and comment are one scholion). It counts as indexed if the commentary index has an entry for it naming a passage of the *Iliad*. Scholia are assigned to the manuscript whose *Iliad* version identifier begins their own (`msAint` belongs to `msA`). A scholion is on the same page as its *Iliad* passage if the two share at least one page (a range of lines is on every page of its lines); entries are compared only where both have DSE records and the *Iliad* passage is in the same manuscript.
- The charts are redrawn when the window is resized. No **Quantity marks** switch: the app shows no passage text.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags. With neither, the whole release is checked.

- `page` — a CITE2 URN: a codex URN checks the scholia on every page of that codex; a page URN checks the scholia on that page.
- `text` — a CTS URN of a work, version, book, passage or range (an exemplar URN names its version): checks the scholia on the pages the DSE puts that text on.
- Both together: the pages they share. In a scoped check a scholion is on the pages of its own DSE records and, if it is indexed, the pages of the *Iliad* passages it is indexed to.
- A value that matches nothing (not a codex or page of the release; a text no DSE record names) is reported in the scope line and ignored.

## Data sources

- `#!citerelationset`: the commentary index (`urn:cite2:hmt:commentary.v1:all`, found through the commentary model in `#!datamodels`) and the DSE (`urn:cite2:hmt:hmtdse.v1:all`) for pages.
- `#!ctscatalog` and `#!ctsdata`: the editions of the *Iliad* and of the scholia, and the labels of the groups of scholia.
- `#!datamodels`, `#!citecollections` and `#!citedata`: the codices and their pages (for the `page` scope).
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.
- A dropped or chosen release is named in the header (*Release: name*).

## Output options

- **Download findings as CSV** saves `commentary-check.csv` with a row per finding and the columns `finding`, `manuscript`, `group`, `scholion`, `iliad`, `scholion pages`, `iliad pages`, `note`. The `finding` values are *not indexed*, *not in editions*, *unresolved Iliad passage* and *not on same page*. The file covers the pages in scope.

## Links

None to other apps. Linked from `hmt-mom.html` and `hmt-mom-archive.html` with `page=<page URN>`, for the commentary checks “scholia not indexed” and “indexed to another page”. The header has links to the home page of the apps and to this app's documentation, both absolute; there is no **Relative links** switch.
