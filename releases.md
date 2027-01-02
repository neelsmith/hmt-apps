# Release notes

## Repository version tag


Current version:  **0.37.1**


**0.37.0**, *?*:
- fixes to archive.html

**0.37.0**, *Jan. 1, 2027*:

- replaces former apps `stringsearch.html` and `lemmatizedsearchc.html` with new app `textsearch.html`
- replaces former apps `quires.html` and `quires-diagram.html` with new app `quireanalysis.html`
- adds new `metersearch.html` app
- adds Iliad lines display option to light-tray apps
- fixes a bug in writing and reading texts cataloged to specific passage values.
- `textcatalog.html` lists successes as well as failures.

**0.36.0**, *Dec. 29, 2026*:

- new app `textcatalog.html`
- adds option to filter content in `dsecheck-books.html`
- adds filtering options to `dsecheck-viz.html`
- tweak display of scholia in standard physical text display. This applies to physical-text, allscholia and abstract-text.


**0.35.0**, *Dec. 29, 2026*:

- new apps `hmtlex.html`, `lemmatizationcheck.html` and `orthography.html`
- group results by metrical pattern in `meterforstring.html`
- property-level values for CITE2 URNs now accepted in all contexts

**0.34.0**, *Dec. 27, 2026*:


- new app `metersurvey.html`


**0.33.0**, *Dec. 27, 2026*:

- new app `meterforlemma.html`

**0.32.0**, *Dec. 26, 2026*:

- new apps `meterforstring.html`, `stringformeter.html` and `metercounts.html`
- tweaks to layout in `quires-diagram.html`
- tweaks to UI in `stringsearch.html`
- implement Blackwell Sort algorithm on string search results


**0.31.0**, *Dec. 25, 2026*: Extensive revisions to UI options, formatting and cross-linking among apps.

- adds options for formatting of diplomatic text display.
- expands linking options in `manuscripts.html`
- links from `quires-diagram.html` to `manuscripts.html`
- interlink `quires.html` and `quires-diagram.html`
- linking from `manuscripts.html` to quires displays
- renames `iliad-scholia-columns.html` to `multitext.html`
- `multitext.html` visually distinguishes minor differences from significant differences


**0.30.0**, *Dec. 24, 2026*:

- adds new app `quires-diagram.html`



**0.29.0**, *Dec. 24, 2026*:

- adds new `quires.html` app
- adds new `datamodelcheck.html` app
- adds new `summary.html` app
- `archive.html` recognizes new data model for named entity indexing
- tweak defaults in `images.html`

**0.28.0**, *Dec. 23, 2026*:

- initial version of new `mep.html` app
- `archive.html` now builds special Venetus A collections
- tweaks to `errors-by-ms.html`, and to `dsecheck-viz.html`, `hmt-mom-viz.html`


**0.27.0**, *Dec. 20, 2026*:

- new app `errors-by-ms.html`
- improved error checking in `archive.html`
- additional display options for caesurae in `metricalslot.html`

**0.26.0**, *Dec. 19, 2026*:

- adds new app `metricalslot.html`
- `hexametergid.html`, `hexametergrid-archive.html` and `reconcilescans.html` add tagging for bucolic diaeresis.


**0.25.0**, *Dec. 17, 2026*:

- `hexametergrid-archive.html` and `reconcilescansion.html` work with valid CITE collections identified by CITE2 URN.
- adds new utility app `collectiondocumenter.html`
- adds new app `scansion.html`



**0.24.0**, *Dec. 16, 2026*:

- new apps for working with meter:`hexametergrid-archive.html`, `hexametergrid.html` and `reconcilescansion.html`


**0.23.0**, *Dec. 15, 2026*:

- renames `codices.html` to `manuscripts.html`
- adds to `manuscripts.html` new cross linking to a text browsing app configured by user 
- renames `iliad-scholia.html` to `physical-text.html`
- renames `iliad-scholia-image.html` to `text-image.html` 
- generalizes support for selecting a reference to any text in a MS in `physical-text.html`, `text-image.html`, `all-scholia.html` and `editorial.html`
- updates unit tests optionally looking for `scratch/hmt-current.cex` so that they work correctly with successive edits of the archive.


**0.22.0**, *Dec. 14, 2026*:

- adds new `abstract-text.html` app
- allows `-rc` naming patterns in archival CEX build from `archive.html`
- bug fixes in `commentary-check.html` and `coverage.html`
- adds  behavior for single- and double-click on RoI to `codices.html`

**0.21.0**, *Dec. 9, 2026*:

- adds new `archive.html` app

**0.20.0**, *Dec. 9, 2026*:


- mods to `hmt-mom.html`
- optional display of "markup" characters in diplomatic texts across all text display apps


**0.19.1**, *Dec. 8, 2026*:

- account for updates to list of valid code points.
- numerous mods to `hmt-mom`.

**0.19.0**, *Dec. 2, 2026*:

- adds `hmt-mom-archive.html` and `hmt-mom-viz.html` apps
- adds commentary-model indexing in `hmt-mom.html`
- addss `page` and `text` optional parameters to `commentary-check.html`

**0.18.0**, *Dec. 2, 2026*:

- adds `hmt-mom.html` app
- `charusage.html` now highlights invalid characters and displays text content on hover


**0.17.0**, *Dec. 2, 2026*:

- renames `propernames.html` to `propernamesearch.html`
- adds new `propernames.html` app to set of `editorial` apps
- in `images.html`, renames `urns` parameter to `images`

**0.16.0**, *Dec. 1, 2026*:

- new app `charusage.html`
- switch allowing relative or absolute links on apps
- linked apps now carry custom data set with them to linked app
- link from `dsecheck-paginated` to `codices`


**0.15.1**, *Nov. 30, 2026*:

- expands checks for bad DSE entries in grouping errors by page in `dsecheck-paginated.html` and in `dsecheck-viz.html` 
- links to pages from `dsecheck-books.html`
- `dse-check.html` adds subgroups of error reporting by codex


**0.15.0**, *Nov. 28, 2026*:


- adds new apps `dsecheck-viz.html`, `iliad-scholia-image.html` and `iliad-scholia-columns.html`
- `dse-check.html` adds per-manuscript summary counts
- corrections to handling of URL parameters in `codices.html`

**0.14.0**, *Nov. 27, 2026*:

- changes `codices.html` to select pages from a light box view rather than a menu
- adds new `urns` parameter to `images.html` for working with a specified *list* of images. Adds interactive selection of images from light table view.
- adds new utility apps `dsecheck-paginated.html` and `dsecheck-books.html`

**0.13.0**, *Nov. 25, 2026*:

- changes response of image display apps `va-facsimile`, `codices` and `images` when both `image` and `text` are identified by URL parameters.
- in `propernames`, displayed proper names are now live search links.
- adds linking to `codices` from all text searching and text browsing apps.


**0.12.1**, *Nov. 25, 2026*:

- adds links from page references to `codices` app on github pages
- fixes a bug in text display in `va-facsimile`
- adds RoI display of indexed texts to `images.html`
- adds option to fold up bar chart in `stringcounter.html`

**0.12.0**, *Nov. 25, 2026*: adds support for interactively citing images with region of interest in `va-facsimile.html`, `codices.html` and `images.html`.


**0.11.3**, *Nov. 24, 2026*: 

- additional reporting on pages covered by DSE records in `dse-check.html`.
- additional reporting on pages edited per MS in `coverage.html`.
- fixes a bug in `images.html` when `image` parameter has an RoI subreference.


**0.11.2**, *Nov. 24, 2026*: updated functionality and lightbox interface in `images.html`. Expanded documentation on several individual apps.


**0.11.1**, *Nov. 24, 2026*: fixes a bug in sequencing of pages in `va-facsimile.html`.

**0.11.0**, *Nov. 24, 2026*:

- adds scholia summary to `coverage.html` app
- adds new `commentary-check.html` app
- adds uniform bookmarking with `text`, `image`, and `page` parameters across all browsing apps (texts, images, manuscript pages)
- adds uniform previous/next navigation to all text displays
- expands documentation for individual apps


**0.10.0**, *Nov. 23, 2026*:  adds new `coverage.html` app.

**0.9.0**, *Nov. 23, 2026*: 

- all apps get standardized menus  with links to docs for invidual apps
- `va-facsimile.html` adds parameters for `text`, `image`
- new page-oriented display in text-focused apps `iliad-scholia.html`, `all-scholia.html` and `editorial.html`

**0.8.0**, *Nov. 23, 2026*: adds `lemmatizedsearch.html` app.



**0.7.0**, *Nov. 20, 2026*: adds `stringcounter.html` app.


**0.6.0**, *Nov. 20, 2026*: adds `stringsearch.html` app.


**0.5.0**, *Nov. 19, 2026*: adds `codices.html` and `propernames.html` apps.


**0.4.0**, *Nov. 19, 2026*: utilities for constructing IIIF manifests and URN maps; new `all-scholia.html` app.


**0.3.0**, *Nov. 19, 2026*: updates `iliad-scholia.html`; adds new app `images.html`.


**0.2.0**, *Nov. 18, 2026*: adds `editorial.html` app. Adds links and version info to all apps.

**0.1.0**, *Nov. 17, 2026*: initial release. Shared code to parse a release of the HMT archive, and two initial apps, an *Iliad* + *scholia* reader, and a Venetus A facsimile reader.


## Facsimile views

### `manuscripts.html`

**0.5.2**, *Dec. 31, 2026*: 

- adds option to display *Iliad* lines as caption in light-tray view

**0.5.1**, *Dec. 25, 2026*: 

- expanded linking options

**0.5.0**, *Dec. 14, 2026*: 

- renames app from `codices.html` to `manuscripts.html`
- adds new cross linking to a text browsing app configured by user 

**0.4.4**, *Dec. 14, 2026*: 

- single click on RoI now highlights passages and related texts in addition to copying text content to clipboard
- double click extracts RoI from source image and opens in new tab

**0.4.3**, *Dec. 1, 2026*: 

- adds option for display of quantity marks

**0.4.2**, *Dec. 1, 2026*: 

- Adds option for relative or absolute links. 
- Links to other apps now carry custom data sets with them.

**0.4.1**, *Nov. 26, 2026*:  corrects handling of URL parameters for `image` and `text`.


**0.4.0**, *Nov. 26, 2026*: 

- changes UI to select pages from a light table view rather than a menu.
- adds option of viewing diplomatic or normalized edition of text.


**0.3.1**, *Nov. 25, 2026*: app now honors `text` URL parameter even if `image` already given

**0.3.0**, *Nov. 25, 2026*: adds support for interactively citing images with region of interest.

**0.2.0**, *Nov. 24, 2026*: Adds uniform bookmarking with `page`, `image` or `text` parameters.

**0.1.1**, *Nov. 23, 2026*: Adds standard menu to top of page.

**0.1.0**, *Nov. 19, 2026*: initial release.  Browse codices, view texts on a page.

### `text-image.html`


**0.2.1**, *Dec. 25, 2026*: 

- expanded linking options

**0.2.0**, *Dec. 14,2026*:

- changes app to support reference to any text
- renames app from `iliad-scholia-image.html` to `text-image.html`



**0.1.2**, *Dec. 9, 2026*: 

- adds option for display of quantity marks


**0.1.1**, *Dec. 1, 2026*: 

- Adds option for relative or absolute links. 
- Links to other apps now carry custom data sets with them.

**0.1.0**, *Nov. 28, 2026*: interleaved view of text passages and documentary images.



### `quireanalysis.html`

**0.1.0**, *Jan. 1, 2027*: initial release.

- replaces formerly separate apps `quires.html` and `quires-diagram.html`.


## Apps starting from  images

### `images.html`

**0.6.3**, *Dec. 24, 2026*: 

- change default thumbnail size to be consistent with other light tray apps

**0.6.2**, *Dec. 9, 2026*: 

- adds option for display of quantity marks

**0.6.1**, *Dec. 2, 2026*: 

- renames `urns` parameter to `images`


**0.6.0**, *Nov. 26, 2026*: 

- adds new `urns` parameter to work with a specified *list* of images.
- adds interactive selection of images from light table view.


**0.5.1**, *Nov. 25, 2026*: app now honors `text` URL parameter even if `image` already given

**0.5.0**, *Nov. 25, 2026*: adds optional display of indeed text to single image view.

**0.4.0**, *Nov. 25, 2026*: adds support for interactively citing images with region of interest.

**0.3.1**, *Nov. 24, 2026*:  fixes a bug handling image URNs with RoI.

**0.3.0**, *Nov. 24, 2026*: adds search on captions;lightbox now displays *all* images with option to scale thumbnails' size.


**0.2.0**, *Nov. 24, 2026*: Adds uniform bookmarking with `page`, `image` or `text` parameters.

**0.1.1**, *Nov. 23, 2026*: Adds standard menu to top of page.

**0.1.0**, *Nov. 19, 2026*: browse all image collections.




## Text browsing apps

### `physical-text.html`

**0.5.2**, *Dec. 29, 2026*: 

- tweak scholia display

**0.5.1**, *Dec. 25, 2026*: 

- improved space organization of layout

**0.5.0**, *Dec. 14, 2026*: 

- now supports browsing by citation of *any* text in a MS, not just *Iliad* passages
- changes name of app from `iliad-scholia.html` to `physical-text.html`

**0.4.2**, *Dec. 9, 2026*: 

- adds option for display of quantity marks


**0.4.1**, *Dec. 1, 2026*: 

- Adds option for relative or absolute links. 
- Links to other apps now carry custom data sets with them.


**0.4.0**, *Nov. 25, 2026*: Adds crosslinking to `codices` on github passages for all passage references.

**0.3.0**, *Nov. 24, 2026*: Adds uniform bookmarking with `page`, `image` or `text` parameters.

**0.2.0**, *Nov. 23, 2026*: Adds standard menu. Changes text display to page orientation.

**0.1.1**, *Nov. 18, 2026*: link to github pages, use app-specific version.

**0.1.0**, *Nov. 17, 2026*: select passage of *Iliad* to read in a particular version. Optionally view scholia on the passage.

### `all-scholia.html`

**0.4.5**, *Dec. 29, 2026*: 

- tweak scholia display

**0.4.4**, *Dec. 25, 2026*: 

- improved space organization of layout

**0.4.3**, *Dec. 14, 2026*: 

- now supports browsing by citation of *any* text in a MS, not just *Iliad* passages

**0.4.2**, *Dec. 9, 2026*: 

- adds option for display of quantity marks

**0.4.1**, *Dec. 1, 2026*: 

- Adds option for relative or absolute links. 
- Links to other apps now carry custom data sets with them.


**0.4.0**, *Nov. 25, 2026*: Adds crosslinking to `codices` on github passages for all passage references.

**0.3.0**, *Nov. 24, 2026*: Adds uniform bookmarking with `page`, `image` or `text` parameters.

**0.2.0**, *Nov. 23, 2026*: Adds standard menu to top of page. Changes to page-oriented text display.

**0.1.0**, *Nov. 19, 2026*: initial release. Same functionality as `iliad-scholia.html` except links edited scholia on the given passage from *all* edited MSS.

### `editorial.html`

**0.3.4**, *Dec. 25, 2026*: 

- improved space organization of layout

**0.3.3**, *Dec. 14, 2026*: 

- now supports browsing by citation of *any* text in a MS, not just *Iliad* passages

**0.3.2**, *Dec. 9, 2026*: 

- adds option for display of quantity marks


**0.3.1**, *Dec. 1, 2026*: 

- Adds option for relative or absolute links. 
- Links to other apps now carry custom data sets with them.


**0.3.0**, *Nov. 25, 2026*: Adds crosslinking to `codices` on github passages for all passage references.

**0.2.0**, *Nov. 24, 2026*: Adds uniform bookmarking with `page`, `image` or `text` parameters.

**0.1.0**, *Nov. 18, 2026*: Browse *Iliad* and *scholia* texts, see diplomatic transcription with interleaved normalized text.


### `multitext.html`


**0.2.0**, *Dec. 25, 2026*: 
- app renamed `multitext.html`
- improved space organization of layout

**0.1.2**, *Dec. 9, 2026*: 

- adds option for display of quantity marks


**0.1.1**, *Dec. 1, 2026*: 

- Adds option for relative or absolute links. 
- Links to other apps now carry custom data sets with them.


**0.1.0**, *Nov. 28, 2026*: Browse multiple versions of *Iliad* and *scholia* in parallel column view.



### `abstract-text.html`

**0.1.1**, *Dec. 25, 2026*: 

- improved space organization of layout


**0.1.0**, *Dec. 13, 2026*: initial release. Read selected passages of text independent of context on manuscript page.











## Text searching apps


### `textsearch.html`

**0.1.0**, *Jan. 1, 2027*: 

- replaces former separate apps `stringsearch.html` and `lemmatizedsearch.html`.

### `stringcounter.html`

**0.3.2**, *Dec. 9, 2026*: 

- adds option for display of quantity marks


**0.3.1**, *Dec. 1, 2026*: 

- Adds option for relative or absolute links. 
- Links to other apps now carry custom data sets with them.


**0.3.0**, *Nov. 25, 2026*: Adds crosslinking to `codices` on github passages for all passage references.

**0.2.0**, *Nov. 24, 2026*: Adds page navigation of search results.

**0.1.1**, *Nov. 23, 2026*: Adds standard menu to top of page.

**0.1.0**, *Nov. 20, 2026*: search text of *Iliad* and *scholia* for strings of text and count results.


### `lemmatizedsearch.html`

> *Removed Jan. 1, 2027.*

**0.3.1**, *Dec. 1, 2026*: 

- Adds option for relative or absolute links. 
- Links to other apps now carry custom data sets with them.


**0.3.0**, *Nov. 25, 2026*: Adds crosslinking to `codices` on github passages for all passage references.

**0.2.0**, *Nov. 24, 2026*: Adds page navigation of search results.

**0.1.1**, *Nov. 23, 2026*: Adds standard menu to top of page.

**0.1.0**, *Nov. 23, 2026*: search text of *Iliad* and *scholia* for text identified by lemma, optionally explore individual passages. Lemmatizations dervied using Patrick Burns' [LatinCy language models](https://latincy.github.io/latincy-book/).




### `stringsearch.html`

> *Removed Jan. 1, 2027.*

**0.3.2**, *Dec. 9, 2026*: 

- adds option for display of quantity marks


**0.3.1**, *Dec. 1, 2026*: 

- Adds option for relative or absolute links. 
- Links to other apps now carry custom data sets with them.


**0.3.0**, *Nov. 25, 2026*: Adds crosslinking to `codices` on github passages for all passage references.

**0.2.1**, *Nov. 25, 2026*: Adds option to fold up bar chart display

**0.2.0**, *Nov. 24, 2026*: Adds page navigation of search results.

**0.1.1**, *Nov. 23, 2026*: Adds standard menu to top of page.

**0.1.0**, *Nov. 20, 2026*: search text of *Iliad* and *scholia* for strings of text.


### `propernamesearch.html`

**0.4.1**, *Dec. 9, 2026*: 

- adds option for display of quantity marks


**0.4.0**, *Dec. 1, 2026*:  app renamed `propernamesearch.html`

**0.3.1**, *Dec. 1, 2026*: 

- Adds option for relative or absolute links. 
- Links to other apps now carry custom data sets with them.

**0.3.0**, *Nov. 25, 2026*: All named entities in text display are now live search links.  Adds crosslinking to `codices` on github passages for all passage references.


**0.2.0**, *Nov. 24, 2026*: Adds page navigation of search results.

**0.1.1**, *Nov. 23, 2026*: Adds standard menu to top of page.

**0.1.0**, *Nov. 19, 2026*: initial release. See instances of proper names in texts.







## Meter



### `scansion.html`

**0.1.1**, *Dec. 19, 2026*:

- adds display of caesurae and bucolic diaeresis.

**0.1.0**, *Dec. 17, 2026*: initial release. Read selected passages with metrical scansion of *Iliad*.



### `metricalslot.html`

**0.1.1**, *Dec. 19, 2026*:

- adds display of caesurae and bucolic diaeresis.

**0.1.0**, *Dec. 19, 2026*: initial release. Read selected passages of *Iliad* with metrical feet indicated; hover shows metrical position of tokens.


### `meterforstring.html`

**0.1.0**, *Dec. 26, 2026*: initial release.


### `meterforlemma.html`

**0.2.0**, *Dec. 31, 2026*: 

- adds interactive bar chart overview.

**0.1.0**, *Dec. 27, 2026*: initial release.


### `stringformeter.html`

**0.1.0**, *Dec. 26, 2026*: initial release.


### `metercounts.html`

**0.1.0**, *Dec. 26, 2026*: initial release.


### `metersearch.html`

**0.1.0**, *Jan. 1, 2027*: initial release.


## Editorial status


### `errors-by-ms.html`


**0.1.1**, *Dec. 20, 2026*: 

- adds link to DSE visualization

**0.1.0**, *Dec. 20, 2026*: initial release.


### `coverage.html`

**0.3.2**, *Dec. 9, 2026*:

- fixes a bug in loading saved archival CEX files

**0.3.1**, *Dec. 1, 2026*: 

- Adds option for relative or absolute links. 
- Links to other apps now carry custom data sets with them.


**0.3.0**, *Nov. 24, 2026*: adds report of edited MS pages per book of the *Iliad*.

**0.2.0**, *Nov. 24, 2026*: summarize coverage of editing of *scholia* in different MSS of the HMT project.

**0.1.0**, *Nov. 23, 2026*: summarize coverage of editing of *Iliad* in different MSS of the HMT project.



### `commentary-check.html`

**0.2.1**, *Dec. 9, 2027*: 

- fixes a bug in loading saved archival CEX files

**0.2.0**, *Dec. 2, 2027*: Adds optional `text` and `page` parameters to limit the scope of the check.

**0.1.0**, *Nov. 24, 2026*: Review consistency of scholia-Iliad indexing.



### `dse-check.html`

**0.2.3**, *Dec. 9, 2026*: 

- adds option for display of quantity marks


**0.2.2**, *Dec. 1, 2026*: 

- Adds option for relative or absolute links. 
- Links to other apps now carry custom data sets with them.

**0.2.1**, *Nov. 29, 2026*: adds links, and groups text-level reporting in subheads by codex.

**0.2.0**,  *Nov. 24, 2026*: Adds reporting on runs on pages in a MS absent from DSE records.

**0.1.1**,  *Nov. 24, 2026*: Adds standard menu to top of page.


**0.1.0**, *Nov. 19, 2026*: Review consistency of DSE indexing.


### `dsecheck-paginated.html`


**0.1.4**, *Dec. 9, 2026*: 

- adds option for display of quantity marks


**0.1.3**, *Dec. 1, 2026*: 

- Adds option for relative or absolute links. 
- Links to other apps now carry custom data sets with them.


**0.1.2**, *Nov. 30, 2026*: link from selected page to `codices.html` app.


**0.1.1**, *Nov. 28, 2026*: Expand check for inconsistencies when grouping by page.

**0.1.0**, *Nov. 27, 2026*: Review consistency of DSE indexing and group results by  MS page.



### `dsecheck-books.html`


**0.1.4**, *Dec. 29, 2026*: 

- add option to filter results by MS

**0.1.3**, *Dec. 9, 2026*: 

- adds option for display of quantity marks


**0.1.2**, *Dec. 1, 2026*: 

- Adds option for relative or absolute links. 
- Links to other apps now carry custom data sets with them.

**0.1.1**, *Nov. 28, 2026*:  Adds list of pages with errors per book.

**0.1.0**, *Nov. 27, 2026*: Review consistency of DSE indexing and group results by *Iliad* book.


### `dsecheck-viz.html`


**0.2.1**, *Dec. 31, 2026*: 

- adds option to display *Iliad* lines as caption in light-tray view

**0.2.0**, *Dec. 29, 2026*:  

- allow filtering by number of inconsitencies

**0.1.2**, *Dec. 20, 2026*: 

- change default image size in light table

**0.1.1**, *Dec. 1, 2026*: 

- Adds option for relative or absolute links. 
- Links to other apps now carry custom data sets with them.


**0.1.0**, *Nov. 27, 2026*: Review consistency of DSE indexing in light tray view.



### `charusage.html`

**0.2.1**, *Dec. 3, 2026*: 

- account for updates to list of valid code points

**0.2.0**, *Dec. 2, 2026*: 

- add highlighting of invalid code points.
- display passage text on hover

**0.1.0**, *Dec. 1, 2026*:  Count frequency of Unicode code points.




### `hmt-mom-archive.html`

**0.1.0**, *Dec. 2, 2026*:  Initial release. Apply `hmt-mom` validation to an entire release dataset.


### `hmt-mom-viz.html`

**0.1.2**, *Dec. 31, 2026*: 

- adds option to display *Iliad* lines as caption in light-tray view

**0.1.1**, *Dec. 20, 2026*: 

- change default image size in light table

**0.1.0**, *Dec. 2, 2026*:  Initial release. Light table view of HMT MOM errors in a release dataset.


### `datamodelcheck.html`

**0.1.0**, *Dec. 23, 2026*: initial release.



### `textcatalog.html`

**0.2.0**, *Dec. 31, 2026*: 

- list validated entries as well as errors.

**0.1.0**, *Dec. 29, 2026*: initial release.


### `lemmatizationcheck.html`

**0.1.0**, *Dec. 29, 2026*: initial release.


### `orthography.html`

**0.1.0**, *Dec. 29, 2026*: initial release.


## Editing new content

### `hmt-mom.html`

**0.4.1**, *Dec. 9, 2026*: 

- separate out scholia indexed to Iliad passage on wrong page from scholia not indexed to an Iliad passage at all


**0.4.0**, *Dec. 9, 2026*: 

- adds link to `dsecheck-books.html`
- in building CEX release, use a single DSE header for all data files in `dse` directory
- handles expanded list of valid characters, and omits some from normalized editions



**0.3.0**, *Dec. 7, 2026*: 

- separately rejects backticks in XML source when building editions.
- omits content of TEI `ref` elements from editions.
- adds light-table display on selection of a MS.
- adds summary of character usage for entire data set on selection of a MS
- adds fuller testing of empty text in XML source and malformed DSE records

**0.2.0**, *Dec. 2, 2026*: 

- adds `citerelationset` indexing scholia to *Iliad* passages to the CEX library it constructs from an editorial repository
- adds `commentary-check` to linked apps validating content

**0.1.0**, *Dec. 1, 2026*: initial release.



### `hexametergrid-archive.html`

**0.1.2**, *Dec. 19, 2026*: 

- tag bucolic diaeresis

**0.1.1**, *Dec. 17, 2026*: 

- lets users define a URN for the collection of scansions and exports valid citedata block.

**0.1.0**, *Dec. 16, 2026*: initial release.


### `reconcilescansion.html`

**0.1.2**, *Dec. 19, 2026*: 

- account for bucolic diaeresis

**0.1.1**, *Dec. 17, 2026*: 


- works with data exported from version 0.1.1 of `hexametergrid-archive.html`.


**0.1.0**, *Dec. 16, 2026*: initial release.



### `archive.html`


**0.2.0`**, *Dec. 21, 2026*:

- adds Venetus A special collections to publication of archive

**0.1.2`**, *Dec. 19, 2026*:

- adds error checking for missing files

**0.1.1`**, *Dec. 9, 2026*:

- allow `-rc` pattern in CEX output file names

**0.1.0**, *Dec. 9, 2026*: initial release. Builds a complete CEX release of the HMT archive.



## Utilities

### `hexametergrid.html`


**0.1.1**, *Dec. 19, 2026*: 

- tag bucolic diaeresis

**0.1.0**, *Dec. 16, 2026*: initial release.


### `collectiondocumenter.html`

**0.1.0**, *Dec. 17, 2026*: initial release.


### `hmtlex.html`

**0.1.0**, *?*: initial release.



## Specialized apps

### `mep.html`

**0.1.0**, *Dec. 23, 2026*: initial release.
