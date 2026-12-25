# scansion.html — Read scanned text by MS page

## Summary

Version 0.1.0. The same reader as `physical-text.html` (same page, same data, same controls, same links), except that an *Iliad* line that has an accepted scansion in the release is shown scanned: each syllable with its metrical value above it, as `hexametergrid.html` shows a scanned line. A line with no accepted scansion is shown as plain text and marked.

## User options and display

- Everything in `physical-text.html` (see its documentation): the **Manuscript** and **Text** menus, the edition choice, the **Passage** box, the manuscript pages with their scholia, previous and next page.
- Scansion is shown only in the **normalized** edition of the *Iliad* (the normalized text is what was scanned), which is also the edition the page starts with. In the diplomatic edition, and in any text that is not the *Iliad*, lines are shown as in `physical-text.html`, without marks.
- A scanned line shows, above each syllable of the normalized text, **–** (long), **⏑** (short) or **×** (anceps, the last syllable of the line); a thin rule begins each foot after the first, and a wider gap follows the end of each word. The main caesura is not marked.
- Which scansions are used: the collections that the release documents (`#!datamodels`) as following the data model `urn:cite2:hmt:datamodels.v1:scansion`, and in them the records whose `accepted` is `true`. A line with more than one accepted record shows each reading, one under the other.
- A line with no accepted scansion is shown as plain text with a **red dotted underline** (hover text: "No accepted scansion for this line"). If an accepted scansion exists but it was made from a different text than the release now has (the text of the record is not the text of the line, after the quantity marks are left out and white space collapsed) the line is shown as plain text with an **amber dotted underline** ("The accepted scansion of this line is of a different text"). Book titles are not marked. If the release has no accepted scansion at all, nothing is marked.
- Each syllable is shown with its own value when the record's feet and syllables agree with a fresh scansion of its text. A record edited so that they no longer agree is shown as the record has it: a foot whose syllables match its pattern in number is shown syllable by syllable, any other foot as one block with its pattern above.

## Optional URL parameters

The same as `physical-text.html`: `text`, `page`, `image`.

## Data sources

- Those of `physical-text.html`, and
- `#!datamodels`, `#!citecollections` and `#!citedata`: the scansion collections. A record is read for its `accepted`, `texturn` (the text URN of the line, like `urn:cts:greekLit:tlg0012.tlg001.msA.scanned:1.1`; the exemplar name is ignored), `text`, `foot1`–`foot6`, `syll1`–`syll6` and `caesura`.

## Output options

None.

## Links

The same as `physical-text.html`.

## Layout

Same layout as physical-text.html: the release status is a small muted line (no box), the choices (including the Diacritics menu) flow in one row, and the Passage box is compact with its Show button beside it.
