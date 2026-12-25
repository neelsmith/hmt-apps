# text-image.html — Read text with images

## Summary

Version 0.2.0. The reader of `physical-text.html` (same page, same data), with a picture of the region of the manuscript page that each line or scholion is indexed to.

## User options and display

- **Manuscript** and **Text** (any text of the manuscript the DSE places on its pages, as in `physical-text.html`), **Edition** (diplomatic or normalized, when the text has both), **Passage**, **Show**, the example buttons, the lines grouped by manuscript page (at most 2,000 lines and 40 pages), the scholia counts and unfolding, **Unfold all scholia** and the **‹ Previous page** / **Next page ›** buttons work as in `physical-text.html`.
- Under each line is the image of the region of the page the DSE puts it on; an unfolded scholion shows the image of its own region.
- Clicking a picture opens the region in the images app (see Links).
- Header menu **Diacritics**: how the extra diacritics `_` (macron), `^` (breve) and `+` (diaeresis) are shown in diplomatic texts: **Unicode** (the default: combining characters U+0304, U+0306, U+0308), **ASCII** (as encoded) or **None** (left out); normalized texts are never changed. The choice is remembered in the browser.
- Text that a release marks with backticks is shown in `<code>` elements, without the backticks.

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
- Region pictures come from the project's IIIF image server (`http://www.homermultitext.org/iipsrv`, `https` when the page is), with the image sizes from each image's `info.json`; they are not in the release, so they need network access even when the release was loaded from a file.

## Output options

None.

## Links

- **Page URN:** the page URN under each page heading links to `manuscripts.html?page=<page URN>`, in a new tab.
- **Passage links:** each *Iliad* line number (and the number of any other text passage) and each scholion heading links to `manuscripts.html?text=<passage URN>`, in a new tab. The passage lists (the buttons you choose a passage from) are not links.
- Links are relative (`manuscripts.html?…`) by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The choice is remembered where the browser allows. The home and Docs links in the header are always absolute.
- **Region pictures** link to `images.html?image=<image URN>@x,y,w,h`, in a new tab; the images app marks the region.
- `hmt-mom.html` and `hmt-mom-archive.html` link here (verify list).
