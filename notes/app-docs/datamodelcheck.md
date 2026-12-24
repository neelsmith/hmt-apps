# datamodelcheck.html — Data model check

## Summary

Version 0.1.1. Reads the `#!datamodels` block of a release, the `#!citeproperties` and the `#!citedata` header lines of the collections that implement each model, and reports inconsistencies. It also lists the collections that no `#!datamodels` row gives a model. Findings are warnings; some differences are intended (for example the entity column of the three name indexes).

## User options and display

- An intro line: the number of data models, collections, findings, and collections without a model.
- **Data models**: a folding box for each model named in `#!datamodels`, with its number of collections and a badge (green “consistent”, or the number of findings). Opened, it lists the findings (each with a short code, then the message) and a table of the collections or relation sets that implement it: URN, kind, description, number of documented properties, and the header line(s) of the data.
- The checkbox **Only models with inconsistencies** shows only the models with findings, opened.
- **Collections without a data model**: collections the release mentions (in `#!citecollections`, `#!citeproperties` or `#!citedata`) that no `#!datamodels` row names, with the blocks that mention them.
- Findings, for one collection: `no-data` (no `#!citedata` block), `no-properties` (data but nothing in `#!citeproperties`), `multiple-headers` (different header lines in its blocks), `header-undocumented` (a column of the header that is not a documented property), `property-not-in-header` (a documented property that is not a column), `undocumented-collection` (the model row names something that is neither a collection nor a relation set), `duplicate-row`. Across the collections of a model: `property-differs` (documented for some collections and not others), `type-differs` (the same property with different types), `column-differs` (a header column in some collections and not others), and for relation sets `relation-header-differs`.
- A `#!citecollections` `URN` may name the property that holds the object URNs (`urn:cite2:hmt:vaquires.v1.sheet:`) as well as the collection; the data of such a collection has a column named for the property instead of `urn`.

## Optional URL parameters

None.

## Data sources

- `#!datamodels`, `#!citecollections`, `#!citeproperties`, `#!citedata` and `#!citerelationset` blocks of the release.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.

## Output options

None; nothing is saved to a file.

## Links

None. Links are relative by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The home and Docs links in the header are always absolute.
- The order of properties in `#!citeproperties` and of columns in `#!citedata` is not significant and is never flagged: each property must match a header column and each column a property, in any order.
