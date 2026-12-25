# images.html — Images

## Summary

Version 0.6.2. Browses the image collections of a release. Choose a collection to see its images as a light box of thumbnails, open an image, and see it with a rectangle over each text passage the DSE indexes to it; select regions of interest and copy their URNs.

## User options and display

**Light box**

- **Collection** menu; **Find** (part of a caption); **Size** slider (90 to 320 pixels; it starts at the smallest); a line says how many images are shown.
- **Copy all URNs** copies the image URNs as a comma-separated list. Shift-click or Shift-drag on thumbnails selects images; then **Copy selected URNs** and **Clear selection** appear.
- Choosing a thumbnail opens the image.

**Viewer**

- **← Images** (or Esc), **‹** and **›** (or `[` and `]`), the image title, the count, and **Rights** (a foldable statement of the image rights).
- When the image has DSE regions, checkboxes for the layers **Iliad**, **Scholia** and **Other** show or hide their rectangles.
- **−**, **+** (or `-`, `+`), **Fit** (or `0`), and **Select** (or Shift-drag) to mark regions of interest, listed in a panel with Copy, Copy all and Clear all, as in `manuscripts.html`. Drag to pan; scroll or pinch to zoom.
- Hovering over a rectangle shows the diplomatic text of the passage.
- A click on a rectangle copies the passage URN and text, and *selects* the region: thick yellow border, fill almost gone. Passages that go with it get a thick dashed pink border: the scholia indexed to an *Iliad* passage, or the *Iliad* passage a scholion comments on (even if their layer is switched off). The message says how many were marked, or that none is indexed to it on this image. Clicking another region moves the selection; clicking where there is no region clears it.
- A double-click on a rectangle opens that region at full resolution in a new tab. Double-clicking elsewhere still zooms in; Shift-double-click zooms out.
- Header menu **Diacritics**: how the extra diacritics `_` (macron), `^` (breve) and `+` (diaeresis) are shown in diplomatic texts: **Unicode** (the default: combining characters U+0304, U+0306, U+0308), **ASCII** (as encoded) or **None** (left out); normalized texts are never changed. The choice is remembered in the browser.
- Text that a release marks with backticks is shown in `<code>` elements, without the backticks.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags. The address follows what is shown.

- `image` — a CITE2 URN: a collection URN opens the light box of that collection; an image URN opens that image. A region `…@x,y,w,h` on the URN is marked on the image.
- `page` — a page URN, `text` — a CTS URN: converted to an image through the DSE and opened; the address is rewritten to `?image=…`.
- `images` — a comma-separated list of image URNs (entries may carry regions): the light box shows just those images; **Back** from an opened image returns to the list. Together with `&image=…`, the image named is opened at once.

## Data sources

- `#!datamodels`, `#!citecollections` and `#!citedata`: the image collections (those that follow the image model, `urn:cite2:cite:datamodels.v1:imagemodel`) and their images, captions and rights; and the codices.
- `#!citerelationset`: the DSE (`urn:cite2:hmt:hmtdse.v1:all`) for the regions, and, for `page` and `text`, the pages.
- `#!ctscatalog` and `#!ctsdata`: the labels and text of the passages.
- The commentary index (`urn:cite2:hmt:commentary.v1:all`, in `#!citerelationset`), read the first time a region is clicked, to mark the scholia or *Iliad* passage that go with it.
- `#!citelibrary`: the release name in the status line.
- Images come from the project's IIIF image server (`http://www.homermultitext.org/iipsrv`, `https` when the page is): thumbnails, sizes from `info.json`, and tiles; they are not in the release, so they need network access.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.

## Output options

- Double-click on a region opens it at full resolution in a new tab.
- Copy to the clipboard: all or selected image URNs, a region URN (image URN plus `@x,y,w,h`), or a clicked passage's URN and text. Nothing is saved to a file.

## Links

- No links to other apps and no **Relative links** switch. The home and Docs links in the header are absolute.
- Linked from `manuscripts.html` (the “N images” link), `text-image.html` (region pictures) and `dse-check.html` (image references).
