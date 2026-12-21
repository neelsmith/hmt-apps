# Analysis of page layout (mise en page)

`mep.html` is an app for analyzing page layout according to two competing theories, the *proximity* theory and the *zone* theory, and comparing their predicted results againsst the actual recorded observations of the HMT data set. 


## Step 1

The app should start form an HMT data set, and let users choose a MS. For initial development, limit the MS choices to Venetus A only and automatically select it. Then users choose a page. The list of choices should include only pages that meet 2 criteria: 1) they must one or more scholia in the main section of scholia (ie, belong it `tlg5026.hmt.msA`), and 2) they must have 0 DSE errors (other errors are OK).

The app then displays the page image with overlaid regions of interest *only* for *Iliad* text and main scholia. The app should outline a minimum rectangle encompassing all the *Iliad* lines.

Hovering over the *Iliad* text shows its *Iliad* reference (book line) and highlights both the *Iliad* passage and any scholia commenting on it. Hovering over a scholion shows the *Iliad* passage it comments on and highlights both scholion and *Iliad* line.

Give the user an option to turn off the display of the background image, default ("off").


## Step 2: trimming scholia areas

The scholia are placed above, below, or adjacent to the Iliad text on the exterior side of the page. (Note that the exterior side will alternate between right on recto pages and left on verso pages.)

HMT indexing uses simple rectangles to mark outer bounds of scholia. If a scholion starts above the Iliad and continues on to the exterior area adjacent to the Iliad, or starts in the exterior adjacent area and continues on to the area below the Iliad, the bounding rectangle for the scholion will overlap with the Iliad area. For an example, look at the DSE entry for scholion 1.67 on page 13 recto, and compare it to the bounding box of the Iliad lines.

In these instances, I want to replace the single overlapping bounding box with the two rectangles resulting from trimming away the overlap with the Iliad area.

For the UI, replace the single overlapping rect with the two trimmed ones, but treat them as though they were a single scholion for user interaction: when the user hovers either of these, both should highlight (along with the Iliad line they comment on).



## Step 3: defining page zones

Each page of the manuscript has explicitly marked zones for different sets of texts. Here are RoIs from a sample page (urn:cite2:hmt:vaimg.2017a:VA085RN_0086) showing the location of the page within the photo, and the location of the four main text blocks within the physical page.

Entire physical page: 0.0449,0.0708,0.8380,0.8658
Iliad block: 0.1516,0.2361,0.4452,0.4918
Upper scholia block: 0.1599,0.1256,0.6407,0.1067
Exterior scholia block: 0.5975,0.2320,0.2048,0.4948
Lower scholia block: 0.1425,0.7271,0.6635,0.1062

For each page, find the minimum bounding rectangle containing all Iliad lines. Use this value for *Iliad block* for the page. From that, compute the correct values for the entire physical page, and for the three scholia blocks. The three scholia zones together are the "target area" for placing scholia on a page.  Indicate the target area on the image.


## The proximity theory

Next we want to model the *proximity* theory. We will create a new set of RoIs positioning each scholion on the page outside the Iliad block according to this theory.

This is an optimization problem. The proximity theory says that scholia are placed as closely as possible to the Iliad line they comment on. Compute the *area* of each scholion (keeping in mind that some may be shared by 2 rectangles), and block out a location as close as possible to its Iliad line with the same area. Use the center of the Iliad line and the center point of your proximity area to determine distance.
Wonderful! One further rule for the proximity theory. The constraints that makes this an optimization problem: 1) scholia cannot overlap and 2) scholia must be in document order.

Give the user the option of turning both the  proximity RoIs and the actual main scholia off or on. Default to main scholia on, proximity off.