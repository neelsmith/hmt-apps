# reconcilescansion.html — Reconcile scansions

## Summary

Version 0.1.0. Merges an older file of hexameter scansions into a newer one, passage by passage, and lets you go on editing the merged result in the same table as `hexametergrid-archive.html`. Both files are the `|`-delimited `.cex` files that `hexametergrid-archive.html` downloads. Nothing is loaded from a release or from the network.

## User options and display

- **Old scansion file** and **New scansion file**: two file choosers. **Merge** is enabled when both are chosen. A file that is not a scansion file (no header line with exactly the columns `urn|accepted|texturn|result|status|text|foot1..foot6|syll1..syll6|caesura|bucolic`; an older file without the `urn` column, which has the text URN in `urn`, is read too, a line with the wrong number of values, or an `accepted` that is not `true` or `false`) gives a message naming the line.
- A report: the number of rows and passages merged, and how many passages fall in each case below (the caesura cases are reported as "old accepted: old rows kept" and "old not accepted: new rows replace the old"). Each case with passages can be opened to list their URNs.
- A **Collection URN** box (as in `hexametergrid-archive.html`), set after each merge to the collection URN found in the `urn` column of the new file (or else of the old file; else `urn:cite2:hmt:{MS}-scansion.v1:`).
- The merged table, with the controls of `hexametergrid-archive.html`: **Passage** filter (`1`, `1.1`, `1.1-1.10`), **Rows per page**, sorting by clicking a column heading, **Original order**, editable cells (changed cells outlined in blue), the `accepted` checkboxes. The summary line counts rows with one reading, several readings and no scansion, and how many are accepted. Merging again, after edits, asks first.

**How the files are merged.** A passage is identified by its `texturn`; its rows are its readings.

1. A passage only in the new file is added; a passage only in the old file is kept.
2. For a passage in both files, if the `text` differs, the new rows replace the old rows.
3. If the text is the same and the rows are identical except for `accepted`, the old rows are kept, so the old `accepted` values survive. This covers the case in the specification (old `true`, new not) and also old `false` against new `true`: an old decision stands when nothing else differs.
4. If the text and the analysis of syllables and meter (`result`, `status`, `foot1..6`, `syll1..6`) are the same and only the placement of the `caesura` differs, each old row is kept if its `accepted` is `true`, and replaced by the new row if it is not (the new row brings its own `accepted`). Readings are paired in order, so a passage with several readings can keep some old rows and take some new ones.
5. If the text is the same but anything else in the analysis differs (the number of readings, `result`, `status`, feet, syllables), the new rows replace the old, with the new `accepted` values. A difference in syllables or meter outweighs a caesura difference.

`bucolic` is not part of the comparison: it follows from `text` and `syll1..4`. A file without a `bucolic` column is still read, and the value is computed.

The merged rows are in the order of the new file, followed by the passages found only in the old file in their order there. No order is inferred from the passage references.

## Optional URL parameters

None.

## Data sources

- The two files chosen by the user, read in the browser (not uploaded).

## Output options

- **Download .cex** saves all the rows of the merged table, with your edits, as `<new file name>-merged.cex`: `|`-delimited UTF-8 text, a header line, `accepted` as `true` or `false`. The first column `urn` is made fresh from the Collection URN and the position of each passage in the merged table, as in `hexametergrid-archive.html` (`1`, `2`, `3a`, `3b`, …): the identifiers of the old and new files are not carried over.
- **Download the rows shown by the filter** appears while a passage filter limits the table and saves just those rows, as `<new file name>-merged-<passage>.cex`.
- The merge itself is not saved anywhere; download it when you have finished.

## Links

- The header has the usual links to the HMT apps home and to the app's documentation.
- The introduction links to `hexametergrid-archive.html`, which writes the files this app reads.
