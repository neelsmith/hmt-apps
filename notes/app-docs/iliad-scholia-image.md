# iliad-scholia-image.html — *Iliad* + scholia reader, with images

## Summary

Identical to `iliad-scholia.html` (same shared code, `src/apps/iliad-scholia/app.js`, and the shared page view) except that the pictures of the regions of interest are shown. The page view takes an optional `extra(pk)` function in its options; `iliad-scholia/app.js` uses `createRoiImages` when `<body data-roi="image">`.

## User options and display

Everything of iliad-scholia (version and text choice, passage box, lines grouped by page, scholia badges, page buttons), plus:

- Below each *Iliad* line, the part of the manuscript image its DSE record(s) index it to. A line with several regions shows each; a line with none shows nothing.
- In the body of a scholion, directly below its text, the picture of the scholion's own region (lemma and comment records are one scholion). Pictures in folded scholia or collapsed panels are not fetched until they are opened.
- A picture that cannot be loaded is marked as such.

- **Code spans in texts:** text a release marks with backticks (Markdown `` `like this` ``) is shown in `<code class="md">` elements, without the backticks (passage text, scholia, snippets, tooltips and popovers; `src/code-spans.js`). A backtick with no partner in its passage is shown as it is. Copied text and CSV keep the Markdown as it is.

## Optional URL parameters

Same as iliad-scholia (`text`, `page`, `image`); nothing new.

Query-string parameters (`?name=value`), never `#` tags.

- `text` — a CTS URN, e.g. `?text=urn:cts:greekLit:tlg0012.tlg001.msA:1.1-1.10`. The URN names the version, optionally a text (`…msA.normalized`) and optionally the passage or range, which is then shown at once.
- `page` or `image` — a page URN or an image URN: shows the *Iliad* lines the DSE puts on it, as one range in the version of that manuscript (for a page of scholia only, the lines they comment on).
- If several are given, `text` wins, then `page`, then `image`. A value that gives no passage puts a message in the form.
- Showing a passage writes `?text=…` (version, text and passage) into the address, so the address is a bookmark of what is on the screen.

## Data sources

Those of iliad-scholia:

- `#!ctscatalog` and `#!ctsdata`: the texts.
- `#!citerelationset`: the DSE (`urn:cite2:hmt:hmtdse.v1:all`) placing passages on pages, and the commentary index (`urn:cite2:hmt:commentary.v1:all`, found through `#!datamodels`) linking scholia to *Iliad* passages.
- `#!datamodels`, `#!citecollections` and `#!citedata`: the codices and their pages (page labels and order).
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched when the page opens; if that fails, a saved copy can be dropped on the page or chosen with the file picker.

Plus:

- The DSE `imageroi` values, for the pictures.
- The pictures themselves come from the IIIF image service named by the image URN, cut as `{service}/x,y,w,h/{width},/0/default.jpg` (width at most 1200 px). The image size comes from `info.json`, fetched once per image; if that fails the region is asked for as percentages (`pct:`).
- Code: `src/roi-images.js` (`roisByPassage`, `regionRequest`, `createRoiImages`) and `src/roi-images.css`.
- **A dropped release is carried to the apps its links open:** when you drop a release file on this app (or choose it with the file picker), its name appears in the header (*Release: name*) and the links to other apps open them with that release instead of the default one; each of them then does the same for its own links. This works for relative and GitHub Pages links alike and between local files, web servers and GitHub Pages, but only for a plain click: a middle or modifier click, or "open in a new tab" from the menu, opens the plain link and the other app loads the default release (or asks for a file). The release is passed from tab to tab with `postMessage`, nothing is stored, and the opening tab must stay open while the new tab loads (a reload of the new tab asks again, so it needs the opening tab open too). An app with no dropped release is not changed: its links open without an opener and the other app loads the default release as before. `src/release-share.js`.

## Output options

None.

## Links

- **Page URN:** the page URN under each page heading links to `codices.html?page=<page URN>`, in a new tab (so your place here is kept).
- **Passage links:** in the page view, each *Iliad* line number (and the number of any other text passage) and each scholion heading ("Scholion 1.13 (main) on 1.9") links to `codices.html?text=<passage URN>`, in a new tab. The passage lists (the buttons you choose a passage from) are not links.
- **Pictures:** each picture links to `images.html?image=<image URN>@x,y,w,h`, in a new tab: the image opens in single-image view with that region highlighted. (`codices.html` has no `image` parameter; `images.html` does, so the links go there.)
- **Relative links:** the addresses above are relative (`codices.html?…`), so the other app is found in the same folder or on the same site, from a file or a web server. The switch **Relative links** in the header (on by default) turns this off: the links then go to the apps on GitHub Pages (`https://neelsmith.github.io/hmt-apps/…`). The setting is remembered in the browser where it lets the page keep it (on a web server it is shared by the apps; opened from files, some browsers keep it per file) and links already on the screen change when it is switched. `src/app-links.js`.
