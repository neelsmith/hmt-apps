# archive.html — HMT archive release builder

## Summary

Version 0.1.1. Builds a complete CEX release of the Homer Multitext archive from two folders on your computer, the `archive` directory of the `hmt-archive` repository and the `hmt-authlists` repository, and saves it as `hmt-<id>.cex`. The diplomatic and normalized editions, the index of scholia to *Iliad* passages and the three name indexes are made from the TEI XML, in the same way as `hmt-mom.html` makes them. Nothing is sent anywhere: files are read where they are.

## User options and display

- **Archive folder**: choose the `archive` directory of `hmt-archive` (the one with `library`, `datamodels`, `tei-editions`, `textconfigs` and the other directories). If you choose the repository root instead, the `archive` directory inside it is used.
- **Authority lists folder**: choose the root of the `hmt-authlists` repository (the one with `catalog` and `data`).
- **Release id**: four digits for the year and one or more letters (`2026a`); for a release candidate add `-rc` and digits (`2026h-rc1`). The **Build the release** button is enabled only when both folders are chosen and the id is valid.
- After a build the page shows:
  - a summary: number of editions and passages made from the XML, DSE records, scholion-to-*Iliad* rows and rows in each name index;
  - **The parts of the release** (15, 16 when the archive has scansions, 17 when it has Venetus A collections, 18 when it has quires): a table of each part, where it came from and its number of lines (1 introductory comment; 2 library header; 3 data models; 4 diplomatic editions; 5 normalized editions; 6 text catalog; 7 DSE; 8 codices; 9 images; 10 authority lists; 11 scholia-to-*Iliad* index; 12 personal names; 13 place names; 14 ethnic groups; 15 relation sets; 16 scansions; 17 Venetus A collections);
  - **Editions made from XML**: URN, source file and number of passages of each;
  - **Warnings**: a count, with each warning unfolding to the passages or lines behind it.
- The status line reports the number of lines of the release built. A problem (a missing file, a bad id) is shown under the form and nothing is saved. That includes a TEI XML file named in `citation.cex` that cannot be read: the build stops and lists the files (the first five and a count), since the release would silently lack their texts. A browser that has been given a folder cannot read a file that has changed on disk since the folder was chosen, so after a `git pull` or any edit choose the folder again. An XML file that can be read but is not well-formed is still only a warning, and its text is left out.
- The release is saved as soon as it is built (see Output options); **Save the release again** saves it a second time.

## Optional URL parameters

None.

## Data sources

Files are read from the two folders you choose; no release is fetched, and a release cannot be dropped on this app.

- From the `archive` directory: `library/header.cex` (a template, with the release id filled in), `datamodels/datamodels.cex`, `textconfigs/catalog.cex`, `textconfigs/citation.cex` (which names each TEI XML file and how it is cited), the TEI XML in `tei-editions`, `dse-catalog/dse-header.cex` and the rows in `dse-data`, `codices`, `images`, `headers/commentary.cex`, `headers/personalnames.cex`, `headers/placenames.cex`, `headers/ethnics.cex`, and `relations`.
- Also from the `archive` directory, the scansions in `scansion`: each data file `scansion/FILE.cex` with its header file `scansion/headers/FILE-header.cex` (`FILE-headers.cex` is accepted too). Files are taken in file-name order. A data file with no header file is left out, and a header file with no data file is ignored, each with a warning; if there are no scansion files at all the release has 15 parts and a warning says so.
- Also from the `archive` directory, the collections of the Venetus A in `venetusAcollections` (similes, text blocks, …), treated exactly like the scansions: each data file `venetusAcollections/FILE.cex` with its header file `venetusAcollections/headers/FILE-header.cex` (`FILE-headers.cex` is accepted too), in file-name order, with the same warnings for a file without a header or a header without a file. Part 17 has each pair as in part 16: the header, a `#!citedata` line, the data file. Without the directory the release has no part 17 and a warning says so.
- Also from the `archive` directory, the quires in `quires`, treated the same way: each data file `quires/FILE.cex` (for example `vaquires.cex`) with its header file `quires/headers/FILE-header.cex` (`FILE-headers.cex` is accepted too, as in `vaquires-headers.cex`), in file-name order, with the same warnings. Part 18 has each pair as in parts 16 and 17: the header, a `#!citedata` line, the data file. Without the directory the release has no part 18 and a warning says so.
- From `hmt-authlists`: `catalog/catalog-data.cex`, `data/astronomy.cex`, `data/citedworks.cex`, `data/hmtnames.cex`, `data/hmtplaces.cex`.
- The scansion part (part 16) is the text of each header file as it is (the blocks that document the data), then a `#!citedata` line, then the text of the data file (which should begin with its column header line; if it already begins with `#!citedata` the label is not repeated), then a blank line before the next pair.
- The introductory comment of the release records the release id and the version of this app.
- Editions are made from the TEI with the citation schemes `hmt-mom.html` understands (`TEIDivLine`, `TEIDivDivLine`, `TEIThreeDivsGrouped`, `TEIDivAb`, `simpleAb`).

## Output options

- A CEX file named `hmt-<id>.cex` (for example `hmt-2026a.cex`). Where the browser offers a save-file dialog, you choose where it goes; otherwise it is downloaded to the browser's downloads folder, and the page says which happened. Cancelling the dialog leaves the release built and unsaved; use **Save the release again**.
- The tables of parts and editions and the warnings are shown on the page only; there is no CSV.

## Links

None to other apps. The header has links to the home page of the apps and to this app's documentation, both absolute. This app has no **Relative links** switch and no *Release:* name in the header.

- **Name indexes** (personal, geographic, ethnic): relation sets with the columns `passage|name|type`. The header comes from `headers/personalnames.cex`, `placenames.cex` and `ethnics.cex` in the archive and should end with `passage|name|type` (a warning says so if it does not). The `passage` and `name` columns are built from the TEI as before; the `type` column is added to every row: `person`, `geographic` or `ethnic` (`MOM_NAME_INDEXES` in `src/mom.js`). `hmt-mom.html` builds the same three columns.

## Citation URNs of `TEIDivDivLine` texts (the Anthology)

The levels of a `TEIDivDivLine` text nest: the outer `div` carries the first part of the reference, the inner `div` the second, the `l` the third (line 1 of `div` 387 in `div` 9 is `9.387.1`). The passage of the citation URN selects part of the text in the same way: `…msA:9` reads every poem of book 9, `…msA:9.387` only poem 387 of book 9, and `…msA:` everything (`divDivLinePassages` in `src/mom.js`). One row per poem makes one edition block for each. A catalog line may carry such a passage (`…msA:9.387`): it is taken to name its version (`catalogHasText` in `src/mom.js`, and the catalog check in `src/text-catalog-check.js`), so there is no warning that the version is missing. Other apps key the catalog by version, though, so the usual form is a catalog line `…msA:` for the whole text.

## Scholia not found (msAmeta)
A `TEIThreeDivsGrouped` row selects `/TEI/text/group[@n=<passage of the URN>]/text[@n=<work id of the URN>]`. For `urn:cts:greekLit:tlg5026.msAmeta.hmt:1` that is group `1`, text `msAmeta`; `scholia/VenetusA-Scholia-meta.xml` has `<group n="4"><text n="msA">` (one scholion, `div n="subscription"`), so nothing matches. The warning now says what was looked for and what the file holds (`scholiaInventory`).
