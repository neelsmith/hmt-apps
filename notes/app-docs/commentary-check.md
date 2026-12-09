# commentary-check.html — Commentary check

## Summary

Gaps between the commentary index, the editions of the scholia and the DSE. Findings are warnings only.

## User options and display

- A summary table by group of scholia: in editions, in index, not indexed, not in editions, other page (indexed to an *Iliad* passage on another page).
- Charts by book, a series for each manuscript: scholia not indexed to an *Iliad* passage; and index entries for scholia not in the editions (a message in place of a chart when there are none).
- With `page` or `text` and at most 40 findings of a kind, its folding lists are shown open.
- Folding lists by group: the scholia in each gap; scholia indexed to an *Iliad* passage that is **not on the same page** of the manuscript (page of each; compared only where both have DSE records and the passage is in the same manuscript); and index entries whose *Iliad* passage cannot be found.

## Optional URL parameters

- `page`: a CITE2 URN. A collection URN (e.g. `urn:cite2:hmt:msA.v1:`) covers every page of that manuscript; a page URN covers only that page.
- `text`: a CTS URN. A work or version URN (no passage) covers every page with text of that document; a book covers only the pages of that book; a range covers the pages from the start through the end of the range; a single passage covers the page of that passage. Pages are those of the DSE records for the passages.
- Both together: only pages in both sets are covered.
- With either, a scholion is checked if one of its own DSE pages, or the page of an *Iliad* passage it is indexed to, is covered. A note above the report says what is covered, with a button to check the whole release. Unusable values are ignored with a warning.

## Data sources

- `#!citerelationset`: the commentary index (`urn:cite2:hmt:commentary.v1:all`, `scholion|iliad`, found through `#!datamodels`) and the DSE (`urn:cite2:hmt:hmtdse.v1:all`).
- `#!ctscatalog` and `#!ctsdata`: the scholia in the editions, and the *Iliad* passages the index points to.
- `#!datamodels` and `#!citelibrary`: the model that finds the commentary index, and the release name in the status line.
- The release (`hmt-current.cex`) is fetched when the page opens; if that fails, a saved copy can be dropped on the page or chosen with the file picker.
- **Dropped release:** a release dropped on the app (or chosen with its file picker) is used instead of the default one, and so is the release held by the app that opened this page (such as `hmt-mom-archive.html`); its name shows in the header as *Release: name*. See `notes/links.md`.

## Output options

- **Download findings as CSV** (`commentary-check.csv`: kind of finding, manuscript, group, scholion, *Iliad* passage, pages, note).

## Links

None: the app builds no links to other apps.
