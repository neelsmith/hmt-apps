# quires.html — Quires of a manuscript

## Summary

Version 0.1.0. Works with the quire analyses of a release: the collections that follow the quire model (`urn:cite2:hmt:quiremodel.v1:`). A quire (or gathering) is a stack of folded sheets; a normal quire is a quaternion of four bifolio sheets, whose eight pages are paired 1–8, 2–7, 3–6 and 4–5 counting from the outermost sheet to the innermost. The objects of a quire analysis are sheets, identified by values like `urn:cite2:hmt:vaquires.v1:3.4`: quire `3`, sheet `4`. In this first version the app offers a menu of the manuscripts that have a quire analysis and lists the quires of the one chosen, each by its ID (`Quire 3`).

## User options and display

- A **Manuscript** menu with each manuscript that has a quire analysis and its number of quires. A release with one such manuscript has it chosen already.
- For the manuscript chosen, a heading with its number of quires and sheets, then a list of its quires, each labelled by its ID (`Quire 3`) with its number of sheets. Clicking a quire unfolds a table with a row for each sheet. Each row has the sheet number and two columns, **Exterior** and **Interior**, each with two cells (the headings **Verso** and **Recto** stand over them), with a narrow, faintly shaded strip between the exterior and the interior: a thumbnail of the verso (left) and of the recto (right) of that side of the sheet, with the page name under it (`12r`), followed in parentheses by *Iliad* (italic) and the range of lines indexed on the page, from the first to the last line of the poem, with book and line at both ends (`12r (Iliad 1.1–1.25)`, `Iliad 1.600–2.40`; a single line is `Iliad 1.5`), when the DSE records index any. The line numbers are links to `physical-text.html`, which shows those lines (`?text=urn:cts:greekLit:tlg0012.tlg001.msA:1.1-1.25`, in the version of the manuscript the DSE records are of); the same for the range in the title of each quire. The title of each quire also gives the range of *Iliad* lines on all its pages (`Quire 1 (4 sheets) Iliad 1.1–1.200`), when there is one. The exterior side is the sheet's `extverso` and `extrecto`, the interior side its `intverso` and `intrecto`. Clicking a thumbnail opens that page in `manuscripts.html` (`?page=` the page URN; the link follows the *Relative links* switch). Hovering over a page shows its label and URN, and over the sheet number the sheet URN and type. The thumbnail is the image the release's codex catalog gives for the page (not the image of its DSE records), fetched from the HMT image server; a page the data leaves out, or an image that does not load, is an empty box.
- A **Size** slider next to the menu sets the width of the thumbnails (60 to 300 pixels; it starts at the smallest, 60), as in the light-table apps. The thumbnails are fetched 300 pixels wide, whatever the slider says.
- The manuscript is named for the codex that the pages of the sheets belong to (for example *Venetus A manuscript*); if there is none, the description of the collection is used.
- Quires and their sheets are in the order of the `sequence` property if the data has one, otherwise in the order of the data (not numeric order of the ID, since the ID is a label).
- A sheet whose ID is not of the form `QUIRE.SHEET` is left out, and a warning names it.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags.

- `page` — a collection-level URN of a codex (`urn:cite2:hmt:msA.v1:`) opens the app on that manuscript; a page URN (`urn:cite2:hmt:msA.v1:12r`) also unfolds the quire that has the page and highlights the page (shaded, with an outline) and scrolls to it. A page that is in no sheet just opens the manuscript. It wins over `ms`; a URN of a codex with no quire analysis is ignored.
- `ms` — the collection URN of a quire analysis (for example `urn:cite2:hmt:vaquires.v1:`); chooses that manuscript. The address follows the menu.

## Data sources

- `#!datamodels`: collections whose model is `urn:cite2:hmt:quiremodel.v1:` (a missing final colon is accepted).
- `#!citecollections`: the description of each collection. The row's `URN` may name the property that holds the URNs of the collection's objects (`urn:cite2:hmt:vaquires.v1.sheet:`), as in the current archive data; the collection is then the one that property belongs to (`urn:cite2:hmt:vaquires.v1:`), and the `sheet` column of the data is where the sheet URNs are read. A collection-level `URN` is accepted too.
- `#!citedata`: the sheets. The URN of a sheet is read from the column of the property the collection's `URN` names (`sheet`), or else from a `urn` or `sheet` column; `gathertype` and `sequence` are used if present, and the page columns (`extrecto`, `intverso`, `intrecto`, `extverso`) name the codex.
- `#!datamodels`, `#!citecollections` and `#!citedata` of the codices, to name the manuscript and to find the image of each page.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.

## Output options

None; nothing is saved to a file.

## Links

None yet. Links are relative by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The home and Docs links in the header are always absolute.

## Cross-links with quires-diagram.html

- The label "Quire X" of each quire is a link to `quires-diagram.html` with the same parameters: `ms`, `quire`, and `page` when the quire is the one holding the requested page.
- `quire=<quire ID>` is now also accepted: it opens that quire (and scrolls to it) without highlighting a page.
