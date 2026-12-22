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


Model for recto pages:

Entire physical page: 0.0449,0.0708,0.8380,0.8658
Iliad block: 0.1516,0.2361,0.4452,0.4918
Upper scholia block: 0.1599,0.1256,0.6407,0.1067
Exterior scholia block: 0.5975,0.2320,0.2048,0.4948
Lower scholia block: 0.1425,0.7271,0.6635,0.1062


Model for verso pages: (12v)

Entire physical page: 0.1146,0.0780,0.8289,0.8606
Iliad block: 0.5072,0.2161,0.3451,0.4760
Upper scholia block: 0.2100,0.1166,0.6199,0.0888
Exterior schola block: 0.2184,0.2054,0.2114,0.5117
Lower scholia block: 0.2200,0.7177,0.6308,0.1381


For each page, find the minimum bounding rectangle containing all Iliad lines. Use this value for *Iliad block* for the page. From that, compute the correct values for the entire physical page, and for the three scholia blocks. The three scholia zones together are the "target area" for placing scholia on a page.  Indicate the target area on the image.


## Placing scholia in the target area.

Next we will build models to place scholia in the target area following each of two theories.

## Step 4: computing scholia area

To place scholia in the target area, we need to know the area they require. This is given by RoI for each scholion, except that RoIs can overlap. Any areas that overlap 2 or more scholia should be evenly divided among them. So to calculate area for a scholion, you could 1) find the area of its RoI 2) deduct any overlapping areas 3) add back its proportion of overlapping areas.


## Constraings on placing scholia in the taget area.

- Scholia must be placed in successive document order in the target area.
- Scholia may not overlap.
- You may leave vertical gaps between scholia if space allows.
- You may place scholia to begin at the same Y value as the preceding scholion (as long as they do not overlap).
- You may reshape scholia into more than one adjoinging rectangle to wrap from the right edge of the target area to the left edge, without overlapping other scholia.
- If the total area of scholia to plot exceeds the target area, you may flow off the bottom but must stay within the horizontal (X) bounds of the target area.


### Step 5: The proximity theory

Next we want to model the *proximity* theory. We will create a new set of RoIs positioning each scholion on the page outside the Iliad block according to this theory.

Successful placement of the scholia in the target area is defined by how closely the Y value of their midpoint matches the Y value of the first Iliad line they comment on. The target to optimize for is the sum of Y value differences for the page.

Give the user the option of turning both the  proximity RoIs and the actual main scholia off or on. Default to main scholia on, proximity off.


## Step 5: The zone theory

In the *zone* theory, the placement of the scholion depends on the location of *Iliad* line it comments on within the *Iliad* block.  Again, we will focus on Y value of the *Iliad* line's center point.

The rules for placement in the zone theory are:
- if the *Iliad* line falls in the top 25% of the *Iliad* zone, the scholion goes in the upper zone.
- if the *Iliad* line falls in the bottom 25% of the *Iliad* zone, the scholion goes in the bottom zone.
- if the *Iliad* line falls in the middle 50% of the *Iliad* zone, the scholion goes in the exterior zone.
- Within the exterior zone, follow the rules of the proximity theory to keep scholia close to the line they comment on. That is, within the exterior zone *only*, minimize the difference between scholion center's Y and Iliad line center's Y.
- When scholia placed in the upper zone exceed its limits, they flow into the exterior zone before exterior zone scholia are added.
- When scholia placed in the exterior exceed its limits, they flow into the lower zone before lower zone scholia are added.



Give the user the option of turning both the  zone RoIs off or on. Default to  off.




