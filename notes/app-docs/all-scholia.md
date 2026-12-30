# all-scholia.html — Cross-manuscript scholia reader

## Summary

Version 0.4.3. Reads a passage of the *Iliad* in a Homer Multitext edition and counts, for each line, the scholia indexed to the same passage in *any* version of the *Iliad*, not only the version being read. The lines are shown in the context of the manuscript page they are on.

## User options and display

- Choose a **Manuscript**, then a **Text** of it (any text the DSE places on its pages, as in `physical-text.html`) and, when it has both, the **Edition**: diplomatic or normalized. Changing the manuscript or text clears the display and fills the passage box with the first ten passages. For a text other than the *Iliad* the page shows its passages as in `physical-text.html` (no scholia counts).
- Enter a **Passage**: a line (`1.5`), a range (`1.1-1.10`) or a whole book (`1`); the example buttons fill the field, and a note shows which books the text has. Press **Show**.
- The summary gives the number of passages and of scholia “in any version of the Iliad”. A note counts commentary relations (in all versions) that could not be matched to a passage (for example `13.UNKNOWN`); these are not counted.
- The lines are grouped by manuscript page (at most 2,000 lines and 40 pages), each page shown whole with the requested lines marked. Each requested line has a badge with its scholia count; clicking it shows the scholia, each open the first time (they can be folded one by one), grouped under a heading for each version (“Venetus A, 2”). Under a line with scholia, a row shows how many come from each version (“Venetus A 2 · Venetus B 2 · …”).
- Lines the DSE records do not place on a page are listed apart, as plain passages.
- Every page has **‹ Previous page** and **Next page ›** buttons; they reopen the app at the *Iliad* lines of the neighbouring page that has indexed text, in that page's version.
- Header menu **Diacritics**: how the extra diacritics `_` (macron), `^` (breve) and `+` (diaeresis) are shown in diplomatic texts: **Unicode** (the default: combining characters U+0304, U+0306, U+0308), **ASCII** (as encoded) or **None** (left out); normalized texts are never changed. The choice is remembered in the browser.
- Text that a release marks with backticks is shown in `<code>` elements, without the backticks.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags.

- `text` — a CTS URN, e.g. `?text=urn:cts:greekLit:tlg0012.tlg001.msA:1.1-1.10`. It names the version, optionally a text of it (`…msA.normalized`) and optionally the passage or range, which is then shown at once.
- `page` or `image` — a page URN or an image URN: shows the *Iliad* lines the DSE puts on it, as one range in the version of that manuscript (for a page of scholia only, the lines they comment on).
- If several are given, `text` wins, then `page`, then `image`. A value that gives no passage puts a message in the form.
- Showing a passage writes `?text=<text URN><passage>` into the address, so the address is a bookmark of what is on the screen.

## Data sources

- `#!ctscatalog` and `#!ctsdata`: the texts.
- `#!citerelationset`: the DSE (`urn:cite2:hmt:hmtdse.v1:all`) placing passages on pages, and the relation sets that follow the commentary model (`urn:cite2:cite:datamodels.v1:commentarymodel`, found through `#!datamodels`) linking scholia to *Iliad* passages; relations are resolved against every version of the *Iliad*.
- `#!datamodels`, `#!citecollections` and `#!citedata`: the codices and their pages (labels and order).
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.
- A dropped or chosen release is named in the header (*Release: name*) and carried to the apps this one's links open (plain clicks only).

## Output options

None.

## Links

- **Page URN** under each page heading: `manuscripts.html?page=<page URN>`, in a new tab.
- **Passage links:** each line number (and the number of any other passage) and each scholion heading in the page view link to `manuscripts.html?text=<passage URN>`, in a new tab. The buttons you choose a passage from are not links.
- No other app links to this one.
- Links are relative (`manuscripts.html?…`) by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The choice is remembered where the browser allows. The home and Docs links in the header are always absolute.

## Layout

Same layout as physical-text.html: the release status is a small muted line (no box), the choices (including the Diacritics menu) flow in one row, and the Passage box is compact with its Show button beside it.
