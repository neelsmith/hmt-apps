# collectiondocumenter.html — Collection documenter

## Summary

Version 0.1.0. Helps compose the blocks that document a CITE collection. You load a `|`-delimited table with a header line that could be the content of a `#!citedata` block; the app guesses the collection URN and fills in editable tables for the `#!citeproperties`, `#!citecollections` and `#!datamodels` blocks, and writes them as a CEX file. It does not read an HMT release; the data is read in the browser and nothing is sent anywhere.

## User options and display

1. **Table of data**: a file chooser. Blank lines and lines beginning `//` are ignored, and so is a first line `#!citedata`. A file with no header line, an empty or repeated column name, or a row with the wrong number of values gives a message naming the line. A summary line gives the number of rows and the columns. (Choosing a second file asks first, because it discards what you have entered.)
2. **Collection URN**: a text box, filled with a guess: the collection part of the object-level CITE2 URNs (`urn:cite2:citebl:burney86pages.v1:1r` gives `urn:cite2:citebl:burney86pages.v1:`) in the column that has such a URN in every row (the column called `urn` if there is more than one such column). If the rows name several collections the commonest is used and a note says so; if no column qualifies the box is empty and a note says to enter it. An entry that is not a collection-level CITE2 URN (`urn:cite2:<namespace>:<collection>:`) gives a message and disables the download. Notes below the box also point out rows whose URN is outside the collection URN you entered, column names with characters that a property URN should not have, and a missing labelling property. The collection URN is what the `#!datamodels` row has. In the `#!citecollections` row, the `URN` is the **property-level** URN of the column that holds the object URNs (`urn:cite2:hmt:vaquires.v1.sheet:` for a column `sheet`), as in the HMT release; if no data table is loaded, the collection URN is written.
3. **Properties** (`Property|Label|Type|Authority list`): a row for each column of the data. The property URN is the collection URN without its last colon, a period, the column name and a colon (`urn:cite2:citebl:burney86pages.v1.sequence:`); it follows the collection URN when you change it. **Type** is a menu of `string`, `number` and `boolean`, preset from the values (`number` if every value is a number, `boolean` if every value is `true` or `false`, otherwise `string`). **Label** and **Authority list** start empty.
4. **Collection** (`URN|Description|Labelling property|Ordering property|License`): one row. The URN follows the collection URN. **Labelling property** and **Ordering property** are menus of the property URNs above (and "none"), so that they are always documented properties; your choice stays when the collection URN changes. **License** starts as `CC-attribution-share-alike`. **Description** starts empty.
5. **Data model** (`Collection|Model|Label|Description`): one row. **Collection** follows the collection URN; the other three start empty.
6. **Export**: a checkbox "Include the original data as a `#!citedata` block" (off by default), a **Download CEX** button, and a preview of the file.

## Optional URL parameters

None.

## Data sources

- The table of data chosen by the user.

## Output options

- **Download CEX** saves `<collection>.cex` (for `urn:cite2:citebl:burney86pages.v1:`, `burney86pages.v1.cex`): `|`-delimited UTF-8 text with the blocks `#!datamodels`, `#!citecollections` and `#!citeproperties`, in that order, each after a blank line, each with its header line; then, if asked for, `#!citedata` with the original header line and rows. A `|` or line break typed into a cell is saved as a space. Labelling and ordering properties are written as property URNs.
- The download is disabled while the collection URN is not valid.

## Links

- The header has the usual links to the HMT apps home and to the app's documentation.
