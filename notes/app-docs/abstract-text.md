# abstract-text.html — Abstract text reader

## Summary

Version 0.1.0. Reads a text of a manuscript by passage rather than by page. Choose a manuscript and one of its texts, name a passage, and move forward or back by that many passages. An *Iliad* line is shown with the number of scholia indexed to it; a scholion is shown with the *Iliad* lines it comments on.

## User options and display

- **Manuscript** menu: the codices that have at least one online text. A text belongs to a codex when the DSE puts a passage of it on a page of that codex.
- **Text** menu: the texts of the chosen manuscript, in the order of the CTS catalog, labelled with the title of the work (plus the version label when the manuscript has two texts with one title).
- **Edition**: *normalized* (the default) or *diplomatic*. If the text has no edition of the kind asked for, the first it has is shown and a note says so. Changing the edition re-runs the display.
- **Passage** box (shown once a text is chosen, and filled with an example range): a passage (`1.5`), a range (`1.1-1.10`) or a whole book (`1`); the example buttons fill the box, and a line says which books the text has. Press **Show**. Passages follow the order of the text, not of the manuscript pages.
- The display gives a summary line (text, reference, number of passages and, for the *Iliad*, scholia), then the passages, at most 1,000 at once (a note says when a range was cut).
- Each passage shows its reference (a link), its text (the lemma of a scholion is set off) and:
  - for an *Iliad* line, a badge with the number of scholia indexed to it; clicking the badge shows those scholia under the line, each of them open the first time (they can be folded one by one);
  - for a scholion, the *Iliad* lines it comments on, taken from the commentary index (at most 40 lines per relation, then “… and N more lines”); a scholion the index does not place says “Not indexed to a passage of the Iliad.”
- **‹ Previous N** and **Next N ›** (above and below the passages) show the neighbouring passages, moving by as many passages as the range last shown held (initially the number you asked for). **Unfold all scholia** / **Fold all scholia** (above, for *Iliad* texts) opens or closes every scholia panel.
- Header menu **Diacritics**: how the extra diacritics `_` (macron), `^` (breve) and `+` (diaeresis) are shown in diplomatic texts: **Unicode** (the default: combining characters U+0304, U+0306, U+0308), **ASCII** (as encoded) or **None** (left out); normalized texts are never changed. The choice is remembered in the browser.
- Text that a release marks with backticks is shown in `<code>` elements, without the backticks.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags.

- `text` — a CTS URN, e.g. `?text=urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:1.1-1.10`. It names a version of a text, optionally its edition (`….diplomatic` or `….normalized`) and optionally a passage or range, which is then shown at once. A value that is not a CTS URN, or names a text that is not an online text placed on a manuscript page, puts a message in the form.
- Showing a passage writes `?text=<text URN of the edition shown><passage>` into the address, so the address is a bookmark of what is on the screen.

## Data sources

- `#!ctscatalog` and `#!ctsdata`: the texts, their titles and version labels.
- `#!citerelationset`: the DSE (`urn:cite2:hmt:hmtdse.v1:all`), which places passages on manuscript pages (used to assign texts to manuscripts), and the relation sets that follow the commentary model (`urn:cite2:cite:datamodels.v1:commentarymodel`), which link scholia to *Iliad* passages.
- `#!datamodels`, `#!citecollections` and `#!citedata`: the codices and their pages.
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.
- A dropped or chosen release is named in the header (*Release: name*) and carried to the apps this one's links open (plain clicks only).

## Output options

None.

## Links

- Every reference to a passage (the passage itself, the *Iliad* lines a scholion comments on, and scholion headings under a line) links to `manuscripts.html?text=<passage URN>`, in a new tab.
- No other app links to this one.
- Links are relative (`manuscripts.html?…`) by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The choice is remembered where the browser allows. The home and Docs links in the header are always absolute.

## Layout

Same layout as physical-text.html: the release status is a small muted line (no box), the choices (including the Diacritics menu) flow in one row, and the Passage box is compact with its Show button beside it.

## Catalog lines with a passage

`release.ctsCatalog()` (`src/hmt-release.js`) reads a catalog URN that has a passage (`…tlg7000.tlg001.msA:9.387`, as for a poem of the Anthology) as naming its version (`…msA:`), with a warning in the release's warnings; a second line for the same version is dropped. The text menus of `abstract-text.html` and `physical-text.html` (`codexTexts`) list a text only if its catalog URN is the version of passages that the DSE puts on a page of the codex, so without this such a text would not appear.
