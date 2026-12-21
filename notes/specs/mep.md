# Analysis of page layout (mise en page)

`mep.html` is an app for analyzing page layout according to two competing theories, the *proximity* theory and the *zone* theory, and comparing their predicted results againsst the actual recorded observations of the HMT data set. 


## Step 1

The app should start form an HMT data set, and let users choose a MS. For initial development, limit the MS choices to Venetus A only and automatically select it. Then users choose a page. The list of choices should include only pages that meet 2 criteria: 1) they must one or more scholia in the main section of scholia (ie, belong it `tlg5026.hmt.msA`), and 2) they must have 0 DSE errors (other errors are OK).

The app then displays the page image with overlaid regions of interest *only* for *Iliad* text and main scholia. The app should outline a minimum rectangle encompassing all the *Iliad* lines.

Hovering over the *Iliad* text shows its *Iliad* reference (book line) and highlights both the *Iliad* passage and any scholia commenting on it. Hovering over a scholion shows the *Iliad* passage it comments on and highlights both scholion and *Iliad* line.

Give the user an option to turn off the display of the background image, default ("off").


### Page boundary display

The colletion `urn:cite2:hmt:pageblocks-va.v1:`  with data model `urn:cite2:hmt:pagezones.v1:` has bounding rectangles for the entire page: the `Folio` property gives the page URN, and `ImageRoI` gives the bounding image. Add a display of the entire page boundary similar to what you already do for the Iliad zone boundary.


## Step 2: trimming scholia areas

The scholia are placed above, below, or adjacent to the Iliad text on the exterior side of the page. (Note that the exterior side will alternate between right on recto pages and left on verso pages.)

HMT indexing uses simple rectangles to mark outer bounds of scholia. If a scholion starts above the Iliad and continues on to the exterior area adjacent to the Iliad, or starts in the exterior adjacent area and continues on to the area below the Iliad, the bounding rectangle for the scholion will overlap with the Iliad area. For an example, look at the DSE entry for scholion 1.67 on page 13 recto, and compare it to the bounding box of the Iliad lines.

In these instances, I want to replace the single overlapping bounding box with the two rectangles resulting from trimming away the overlap with the Iliad area.

For the UI, replace the single overlapping rect with the two trimmed ones, but treat them as though they were a single scholion for user interaction: when the user hovers either of these, both should highlight (along with the Iliad line they comment on).


