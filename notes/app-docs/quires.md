# quires.html — Quires of a manuscript

## Summary

Version 0.1.0. Works with the quire analyses of a release: the collections that follow the quire model (`urn:cite2:hmt:quiremodel.v1:`). A quire (or gathering) is a stack of folded sheets; a normal quire is a quaternion of four bifolio sheets, whose eight pages are paired 1–8, 2–7, 3–6 and 4–5 counting from the outermost sheet to the innermost. The objects of a quire analysis are sheets, identified by values like `urn:cite2:hmt:vaquires.v1:3.4`: quire `3`, sheet `4`. In this first version the app offers a menu of the manuscripts that have a quire analysis and lists the quires of the one chosen, each by its ID (`Quire 3`).

## User options and display

- A **Manuscript** menu with each manuscript that has a quire analysis and its number of quires. A release with one such manuscript has it chosen already.
- For the manuscript chosen, a heading with its number of quires and sheets, then a list of its quires, each labelled by its ID (`Quire 3`) with its number of sheets; hovering over a quire lists the URNs of its sheets.
- The manuscript is named for the codex that the pages of the sheets belong to (for example *Venetus A manuscript*); if there is none, the description of the collection is used.
- Quires and their sheets are in the order of the `sequence` property if the data has one, otherwise in the order of the data (not numeric order of the ID, since the ID is a label).
- A sheet whose ID is not of the form `QUIRE.SHEET` is left out, and a warning names it.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags.

- `ms` — the collection URN of a quire analysis (for example `urn:cite2:hmt:vaquires.v1:`); chooses that manuscript. The address follows the menu.

## Data sources

- `#!datamodels`: collections whose model is `urn:cite2:hmt:quiremodel.v1:` (a missing final colon is accepted).
- `#!citecollections`: the description of each collection. The row's `URN` may name the property that holds the URNs of the collection's objects (`urn:cite2:hmt:vaquires.v1.sheet:`), as in the current archive data; the collection is then the one that property belongs to (`urn:cite2:hmt:vaquires.v1:`), and the `sheet` column of the data is where the sheet URNs are read. A collection-level `URN` is accepted too.
- `#!citedata`: the sheets. The URN of a sheet is read from the column of the property the collection's `URN` names (`sheet`), or else from a `urn` or `sheet` column; `gathertype` and `sequence` are used if present, and the page columns (`extrecto`, `intverso`, `intrecto`, `extverso`) name the codex.
- `#!datamodels`, `#!citecollections` and `#!citedata` of the codices, to name the manuscript.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.

## Output options

None; nothing is saved to a file.

## Links

None yet. Links are relative by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The home and Docs links in the header are always absolute.
