# quires-diagram.html — Diagrams of the folios of a quire

Like `quires.html`, it offers a menu of the manuscripts that have a quire analysis (collections following `urn:cite2:hmt:quiremodel.v1:`) and lists the quires of the one chosen, but works with *folios*, not pages: a folio has two sides, recto and verso, so `12r` and `12v` are both folio 12.

## Display

- **Manuscript** menu (chosen already when the release has one) and a row for each quire (see Unfolding quires below), with its number of sheets and the range of *Iliad* lines on its pages (the line numbers link to `physical-text.html`, as in `quires.html`).
- Choosing a quire draws its diagram: the folios one under another in the order they lie in the codex, the number of each folio at the right, each followed by the range of *Iliad* lines indexed on its two sides (`Iliad 1.1–1.50`) if there is one. Each bifolio sheet is a bracket joining its two folios; the outermost sheet's bracket is leftmost and encloses the others, as in a quire diagram of a codicological description. The title has the manuscript, the quire and the range of *Iliad* lines of the whole quire.
- After each folio number come **(recto, verso)**, the two words links to those pages in `manuscripts.html` (`?page=` the page URN); a side the data lacks is left out.
- The line numbers of the ranges (of the folios and of the quire) are links to `physical-text.html`, which shows those lines (`?text=` the range as a CTS URN such as `urn:cts:greekLit:tlg0012.tlg001.msA:1.1-1.50`).
- Hovering over a bracket names the sheet; over a folio, the pages it has in the data.

## How the folios are paired

In a sheet the exterior recto is the first folio and the exterior verso the second (the interior verso and interior recto are the other sides of the same two folios, used if an exterior page is missing). Quire 1 of the Venetus A has the sheets 12r/19v, 13r/18v, 14r/17v, 15r/16v, so its diagram has the folios 12 13 14 15 16 17 18 19 with the pairs 12–19, 13–18, 14–17, 15–16, each bracketing the next. The first folios of the sheets, outermost first, come first and the second folios follow, innermost first (`quireFolios` in `src/quires.js`). A sheet with only one folio in the data gets a bracket with no partner.

## URL parameters

`ms` (collection URN of the quire analysis) and `quire` (quire ID, e.g. `3`) choose a manuscript and a quire; the address follows the choices. `page` — a collection-level URN of a codex (`urn:cite2:hmt:msA.v1:`) opens the app on that manuscript; a page URN (`urn:cite2:hmt:msA.v1:12r`) also draws the quire that has the page, with a shaded band behind the folio of the page and the word for its side (recto or verso) in bold. It wins over `ms` and `quire`; a page in no sheet just opens the manuscript.

## Data sources

As for `quires.html` (`#!datamodels`, `#!citecollections`, `#!citedata` of the quire collections and the codices, and the DSE records for the *Iliad* ranges).

## Cross-links with quires.html

The quire number is drawn to the left of the diagram, linked to `quires.html` with the same parameters (`ms`, `quire`, and `page` when the requested page is in the quire shown).

## Unfolding quires

The quires are listed as in `quires.html`: one row for each (label, number of sheets, *Iliad* range), and clicking a row unfolds its diagram in place (`<details>`; the diagram is drawn when first opened). Several can be open at once. The address (`quire`, or the quire of `page`) opens that quire and scrolls to it (to the highlighted folio, for a page); opening a quire sets `quire` in the address. The diagram styles are under the class `.diagram`.
