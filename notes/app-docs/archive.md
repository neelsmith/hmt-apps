# archive.html — Build a release from the HMT archive

## Summary

Builds a CEX release of the HMT archive from a clone of the `hmt-archive` repository (its `archive` directory) and of the `hmt-authlists` repository, and saves it as `hmt-<release id>.cex`. It is the counterpart of `hmt-mom.html`, which builds a working release from an editorial repository. Code: `src/archive.js` (the release), `src/mom.js` (the editions and indexes, shared with `hmt-mom.html`) and `src/apps/archive/`.

## User options and display

- **Archive folder:** the `archive` directory of `hmt-archive` (the one with `library`, `datamodels`, `tei-editions`, `textconfigs`, …). A folder that holds `archive/library/header.cex` (the repository itself) is accepted too, and its `archive` directory used. **Authority lists folder:** the root of `hmt-authlists`. Both are chosen with the browser's folder picker; the files are read in the browser and nothing is sent anywhere.
- **Release id:** four digits and one or more letters (`2026a`), or for a release candidate that id, `-rc` and one or more digits (`2026h-rc1`). The **Build the release** button is enabled when both folders are chosen and the id is valid.
- When the release is built it is saved as `hmt-<id>.cex`: with the browser's "save as" dialog where it has one (Chrome, Edge), otherwise as a download into the browser's downloads folder. **Save the release again** saves it once more.
- A report lists the 15 parts with their lines, the editions made from the XML (with their passage counts), the rows of the DSE and of each index, and the warnings; a warning about lines or passages unfolds to list them.
- A file the release needs that cannot be read is an error naming the file; no release is saved then.

## Optional URL parameters

None.

## Data sources

The release has 15 parts, in this order, separated by blank lines:

1. A comment naming the release id and the version of `archive.html`.
2. `library/header.cex`, a template: comment lines (`//`) are removed and `RELEASE_ID` is replaced by the release id.
3. `datamodels/datamodels.cex`, as it is.
4. The **diplomatic** editions, and 5. the **normalized** editions, made from the TEI XML as `hmt-mom.html` makes them (see `hmt-mom.md`; the citation schemes `TEIDivLine`, `TEIDivDivLine`, `TEIThreeDivsGrouped`, `TEIDivAb` and `simpleAb`). `textconfigs/citation.cex` names each XML file (columns after the third are ignored); a file is found as written, under `tei-editions/`, or by its name anywhere under `tei-editions/`.
6. `textconfigs/catalog.cex`, as it is.
7. The DSE: `dse-catalog/dse-header.cex`, then the three-column data lines of every `.cex` file in `dse-data/`; the configuration at the top of each of those files (`#!citerelationset`, `urn|…`, `label|…` and the line of column names) is ignored, and a line without three values is left out, with a warning that lists it.
8. All `.cex` files of `codices/`, 9. of `images/`, in file-name order (numbers in numeric order; the directory listing order of the file system is not used, since a browser cannot know it).
10. The authority lists, from `hmt-authlists`: `catalog/catalog-data.cex`, `data/astronomy.cex`, `data/citedworks.cex`, `data/hmtnames.cex` and `data/hmtplaces.cex`.
11. `headers/commentary.cex`, then the rows of the index of scholia to *Iliad* passages made from the XML.
12. `headers/personalnames.cex`, 13. `headers/placenames.cex`, 14. `headers/ethnics.cex`, each followed by the rows of that index of names made from the XML (see *Name indexes* in `hmt-mom.md`).
15. All `.cex` files of `relations/`.

Only `.cex` files are used in `codices/`, `images/` and `relations/`; other files are ignored. In every part the trailing white space of a file is trimmed.

## Output options

The file `hmt-<release id>.cex`.

## Links

The header has the link to the apps home page and to these docs.

The warning about names with an `n` that is not a CITE2 URN unfolds to list those names, each as the row of the name index (passage and name, then the `n` as written).
