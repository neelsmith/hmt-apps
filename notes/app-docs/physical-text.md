# physical-text.html — Read text by MS page

## Summary

Version 0.5.0. Reads a passage of any text of a manuscript, in the context of the manuscript page it is on. On a page each scholion is shown under the *Iliad* line it comments on, and each *Iliad* line has the number of scholia on it. (The same page code serves `editorial`, `all-scholia` and `text-image`, which still offer only the versions of the *Iliad*; the menus below are for this app, `<body data-texts="any">`.)

## User options and display

- Choose a **Manuscript** (a codex with at least one online text placed on its pages by the DSE; the first is chosen at the start), then a **Text** from the menu of the texts of that manuscript, as in `abstract-text.html` (the *Iliad*, other texts such as the selected poems of the Venetus A, and each group of scholia; named by the title of the work, with the version's label when two texts have one title). When the text has both, the **Edition** (radio buttons): diplomatic or normalized.
- Changing the manuscript or the text clears the display and fills the passage box with the first ten passages of the text; the example buttons and the note of books follow the text.
- The count for an *Iliad* line is the number of scholia indexed to it in the version being read. For a text other than the *Iliad* the summary counts passages only.
- Enter a **Passage** of the chosen text: a passage (`1.5`), a range (`1.1-1.10`) or a whole book (`1`), or for a text such as the Anthology any part of the reference that holds several passages (`9.387`); a scholion is cited as a whole (`1.28`). The example buttons fill the field, and a note shows which books the text has. Press **Show**. Changing the version or text re-runs the display.
- The display lists the passages grouped by manuscript page (at most 2,000 lines and 40 pages), each line with a badge counting its scholia; clicking the badge shows them, each scholion open the first time (they can be folded one by one). Requested lines are marked. A note lists passages the DSE does not place on a page.
- **Unfold all scholia** opens or folds every scholion on a page.
- Every manuscript page has **‹ Previous page** and **Next page ›** buttons (disabled at the first and last page of a codex). They reopen the app at the neighbouring page: for the *Iliad*, its lines there (skipping pages with no indexed text; the address becomes the `?text=…` range of that page, in the version of the page, so the version may change); for any other text, the passages of the chosen text on the nearest page in that direction that has some, or a message if there is none.
- Header menu **Diacritics**: how the extra diacritics `_` (macron), `^` (breve) and `+` (diaeresis) are shown in diplomatic texts: **Unicode** (the default: combining characters U+0304, U+0306, U+0308), **ASCII** (as encoded) or **None** (left out); normalized texts are never changed. The choice is remembered in the browser.
- Text that a release marks with backticks is shown in `<code>` elements, without the backticks. Copied text keeps the Markdown as it is.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags.

- `text` — a CTS URN, e.g. `?text=urn:cts:greekLit:tlg0012.tlg001.msA:1.1-1.10` or `?text=urn:cts:greekLit:tlg5026.msA.hmt.diplomatic:1.1-1.3`. The URN names the version of any text the DSE puts on a manuscript page, optionally the edition (`…msA.normalized`) and optionally the passage or range, which is then shown at once; the manuscript menu follows.
- `page` or `image` — a page URN or an image URN: shows the *Iliad* lines the DSE puts on it, as one range in the version of that manuscript (for a page of scholia only, the lines they comment on).
- If several are given, `text` wins, then `page`, then `image`. A value that gives no passage puts a message in the form.
- Showing a passage writes the parameter into the address, so the address is a bookmark of what is on the screen.

## Data sources

- `#!ctscatalog` and `#!ctsdata`: the texts.
- `#!citerelationset`: the DSE (`urn:cite2:hmt:hmtdse.v1:all`) placing passages on pages, and the commentary index (`urn:cite2:hmt:commentary.v1:all`, found through `#!datamodels`) linking scholia to *Iliad* passages.
- `#!datamodels`, `#!citecollections` and `#!citedata`: the codices and their pages (page labels and order).
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.
- A dropped or chosen release is named in the header (*Release: name*) and carried to the apps this one's links open (plain clicks only).

## Output options

None.

## Links

- **Page URN:** the page URN under each page heading links to `manuscripts.html?page=<page URN>`, in a new tab.
- **Passage links:** each *Iliad* line number (and the number of any other text passage) and each scholion heading links to `manuscripts.html?text=<passage URN>`, in a new tab. The passage lists (the buttons you choose a passage from) are not links.
- Links are relative (`manuscripts.html?…`) by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The choice is remembered where the browser allows. The home and Docs links in the header are always absolute.

## Layout of the choices

Manuscript, Text, Edition and Diacritics are laid out in one wrapping row (`.choices`), each as wide as it needs to be, instead of one full-width field each. The Diacritics menu sits in that row, after Edition, rather than in the header: `initMarksSwitch(host)` (in `src/text-marks.js`) puts it in `host` as a field when given an element; the other apps, including `all-scholia.html` which shares this code, still have it in the header.
