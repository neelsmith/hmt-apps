# iliad-scholia.html — *Iliad* + *scholia* reader

## Summary

Version 0.4.1. Reads a passage of the *Iliad* in a Homer Multitext edition, with the number of scholia on each line, in the context of the manuscript page it is on.

## User options and display

- Choose the **Version of the *Iliad*** (versions with no online text are listed but disabled) and, when it has both, the **Text**: diplomatic or normalized.
- The count for a line is the number of scholia indexed to it in the version being read.
- Enter a **Passage**: a line (`1.5`), a range (`1.1-1.10`) or a whole book (`1`); the example buttons fill the field, and a note shows which books the text has. Press **Show**. Changing the version or text re-runs the display.
- The display lists the lines grouped by manuscript page (at most 2,000 lines and 40 pages), each line with a badge counting its scholia; clicking the badge unfolds them. Requested lines are marked. A note lists passages the DSE does not place on a page.
- **Unfold all scholia** opens or folds every scholion on a page.
- Every manuscript page has **‹ Previous page** and **Next page ›** buttons (disabled at the first and last page of a codex). They reopen the app at the *Iliad* lines on the neighbouring page (skipping pages with no indexed text); the address becomes the `?text=…` range of that page, in the version of the page, so the version menu may change.
- Header switch **Quantity marks** (on by default): shows or hides `_`, `^` and `+` in diplomatic texts; normalized texts are never changed. The choice is remembered in the browser.
- Text that a release marks with backticks is shown in `<code>` elements, without the backticks. Copied text keeps the Markdown as it is.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags.

- `text` — a CTS URN, e.g. `?text=urn:cts:greekLit:tlg0012.tlg001.msA:1.1-1.10`. The URN names the version, optionally the text (`…msA.normalized`) and optionally the passage or range, which is then shown at once.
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

- **Page URN:** the page URN under each page heading links to `codices.html?page=<page URN>`, in a new tab.
- **Passage links:** each *Iliad* line number (and the number of any other text passage) and each scholion heading links to `codices.html?text=<passage URN>`, in a new tab. The passage lists (the buttons you choose a passage from) are not links.
- Links are relative (`codices.html?…`) by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The choice is remembered where the browser allows. The home and Docs links in the header are always absolute.
