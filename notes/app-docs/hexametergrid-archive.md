# hexametergrid-archive.html — Hexameter grid

## Summary

Version 0.1.0. Scans the meter of the diplomatic text of the *Iliad* in one manuscript of the current HMT release and shows the results in a paged table whose cells can be edited. A line with exactly one reading starts out accepted; the others wait for a person to decide. The edited table can be downloaded as `|`-delimited text (a `.cex` file). The scansion is the rule-based analyzer of `scratch/hexameter-scansion.html` (a JavaScript port of the analyzer in branker/hexameter), kept in `src/hexameter.js`.

## User options and display

- **Manuscript** menu: each version of the *Iliad* in the release that has a diplomatic text, with its number of lines (the titles of books are not lines). Choosing one scans every line of its diplomatic text; a progress bar and line count show while it runs (about two seconds for the Venetus A). Choosing another manuscript afterwards asks first if you have changed the table, since that discards your changes.
- **Passage** box: limits the table to a book (`1`), a line (`1.1`), a range (`1.1-1.10`, also `1.1-10`) or a range of books (`1-3`). It applies as you type; a reference that is not in the text gives a message. References are treated as arbitrary strings: only the order of the lines in the manuscript counts. A range is every row in the stretch of the text between its two ends, whichever of them the manuscript has first (if it has 1.2 before 1.1, `1.1-1.2` shows both), including any other lines that lie between them. A single book is just the rows whose reference begins with that book number and a dot, wherever they are. A line with several readings shows all of them.
- **Rows per page** (25, 50, 100 or 250) and a pager above and below the table: First, Previous, a page number box, Next, Last, and the range of rows shown.
- A summary line: rows and lines scanned, how many rows are shown, how many lines have one reading, several readings or no scansion, how many rows are accepted, and how many cells have been changed.
- The table has one row for each reading of a line, with the columns, in this order: `accepted`, `texturn`, `result`, `status`, `text`, `foot1`–`foot6`, `syll1`–`syll6`, `caesura`, `bucolic`.
  - `accepted`: a checkbox, true when `status` is `ok` and `result` is `1/1`, false otherwise.
  - `texturn`: the passage URN of the diplomatic text with `scanned` for the name of the exemplar (`urn:cts:greekLit:tlg0012.tlg001.msA.scanned:1.1`).
  - `result`: the number of the reading and the number of readings of the line (`1/1`, `1/2`, `2/2`); `0/0` when there is no reading.
  - `status`: `ok`; `multiple readings (2)`; or the reason there is none (`no scansion`, `blank`, `error: …`).
  - `text`: the text scanned: the diplomatic text without the quantity marks `_`, `^` and `+`, with white space made single spaces and the ano teleia and middle dot written as `:`.
  - `foot1`–`foot6`: the pattern of each foot: `-uu` dactyl, `--` spondee, `-x` the last foot (last syllable either length).
  - `syll1`–`syll6`: the syllables of each foot, separated by spaces (`Μῆ νιν ἄ`). A word's final consonants stay with its last syllable.
  - `caesura`: the foot (1–6) and the syllable of that foot that the main caesura follows, joined by a dot: `3.1` is after the first syllable of the third foot, as in *Iliad* 1.1 (`Μῆνιν ἄειδε θεὰ // Πηληϊάδεω Ἀχιλῆος`). Empty if the line has none or has no scansion.
  - `bucolic`: `true` if the line has bucolic diaeresis, a word break before the fifth foot (between the fourth and the fifth foot: the last syllable of the fourth foot ends a word), `false` if not; empty if the line has no scansion. It is worked out from the text and the syllables of the first four feet (`bucolicOfFields` in `src/hexameter.js`; a syllable that holds the end of one word and the beginning of the next, `δ' ἰφ`, begins its foot before its first letter). In the Venetus A it is `true` for 9,574 of the 15,506 rows that have a scansion (62%). Like every cell but `accepted` it can be edited, and an edit is not checked against the syllables.
- **Collection URN** box: the CITE2 collection-level URN for this set of scansions, used when the table is downloaded. It starts as `urn:cite2:hmt:{MS}-scansion.v1:`, where `{MS}` is the version id of the manuscript (`urn:cite2:hmt:msA-scansion.v1:` for the Venetus A), and is set again each time a manuscript is scanned. Edit it freely; a value that is not a collection-level CITE2 URN (`urn:cite2:<namespace>:<collection>:`) gives a message and stops the download.
- **Sorting:** click a column heading to sort the table by it (a ▲ or ▼ shows the direction); click again for descending, a third time to return to the order of the text. While a sort is in force, an **Original order** button next to the downloads does the same in one click; it restores the order of the lines in the manuscript (then reading 1, 2, …), which sorting the `urn` column cannot do, because that sorts the URNs themselves. Runs of digits inside values sort as numbers (`1.2` before `1.10`), a convenience for reading a column and not passage order, empty cells come last, and the sort applies to the rows the passage filter shows. Edits do not re-sort until the table is redrawn.
- Every cell but `accepted` is edited in place (click, type, Enter or Tab to finish). Cells that differ from what was scanned are outlined in blue. Rows with several readings are shaded yellow, rows without a scansion red. Edits are kept in the page only: they are lost when the page is closed or reloaded (the browser asks first if there are any), so download them first.
- There is no **Quantity marks** switch and no **Relative links** switch: the quantity marks are always left out of what is scanned, and the app has no links to other apps.

## Optional URL parameters

None.

## Data sources

- `#!ctscatalog` and `#!ctsdata`: the versions of the *Iliad* (`tlg0012.tlg001`) and their `diplomatic` exemplars. The text is read as the release has it, whatever the quantity marks setting of other apps says.
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.
- A dropped or chosen release is named in the header (*Release: name*).

## Output options

- **Download .cex** saves all the rows, with your edits, as `hexameter-<version>.cex` (for the Venetus A, `hexameter-msA.cex`): `|`-delimited UTF-8 text, no byte-order mark, a header line with the column names above, one line for each row, `accepted` as `true` or `false`. A `|`, tab or line break typed into a cell is saved as a space. The file has one more column, `urn`, first of all: the collection URN followed by an identifier for the row. The identifier is a number for each distinct `texturn`, counting from 1 in the order of the lines in the manuscript (the first passage is 1, the next 2, …; sorting and filtering do not change it), and, for a passage with more than one scansion, a lower-case letter after it: `3a`, `3b`, … (so `urn:cite2:hmt:msA-scansion.v1:3b`). The identifier is worked out over all the rows, so a filtered download keeps the identifiers it has in the whole table.
- **Download the rows shown by the filter** appears while a passage filter limits the table, and saves just those rows, as `hexameter-<version>-<passage>.cex`.

## Links

None to other apps, and no app links to it. The header has links to the home page of the apps and to this app's documentation, both absolute.
