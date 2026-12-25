# metricalslot.html — Metrical positions of tokens

## Summary

Version 0.1.0. The same reader as `physical-text.html` (same page, same data, same controls, same links), except that it also loads the metrical data of the release, and that the words of an *Iliad* line can be hovered over: the tip gives the word's **metrical position**, the `foot.syllable` id of the syllable or syllables of the line's accepted scansion that the word is in. A test of the token ids of `src/tokenize.js` against the scansions.

## User options and display

- Everything in `physical-text.html` (see its documentation): the **Manuscript** and **Text** menus, the edition choice, the **Passage** box, the manuscript pages with their scholia, previous and next page.
- In an *Iliad* line (not a book title) every lexical token is a word that can be hovered over (touch: tapped); words that have a position are underlined with a dotted line. Punctuation is not a token to hover over.
- The tip shows the word, its token id (`t1`, `t2`, … see `notes/2026-12-18-tokenization.md`) and **metrical position** *foot.syllable*, with the metrical value of each syllable in parentheses (– long, ⏑ short, × anceps): `1.1` is the first syllable of the first foot, `3.2` the second of the third. A word that lies in several syllables has the range, as in `3.2–5.1` (`Πηληϊάδεω`); syllables that do not follow one another are given as separate runs (`1.1, 2.1`). A syllable can hold the end of one word and the beginning of the next (`δ' ἰφ` is `2.1`), so two words can share a position.
- A line with more than one accepted scansion (more than one reading) gives each in the tip (`reading 1: …`).
- A word with no position says why: *no accepted scansion for this line*; *the accepted scansion is of a different text* (the text of the record is not the normalized text of the line); *this release has no metrical data*; *the diplomatic text of this line is not the text that was scanned*, or *the text of this line does not agree with its scansion*.
- Both editions work. The scansion is of the normalized text; for the diplomatic edition the tokens (with `_`, `^` and `+` as the release has them, whatever the "Quantity marks" switch says) are matched with the syllables letter by letter, and a line whose diplomatic text is spelled differently has no positions.
- Which scansions are used: those of `scansion.html` (collections that follow `urn:cite2:hmt:datamodels.v1:scansion`, records whose `accepted` is `true`).

## Optional URL parameters

The same as `physical-text.html`: `text`, `page`, `image`.

## Data sources

Those of `scansion.html`: the texts, the DSE, the codices, and the scansion collections of the release (`#!datamodels`, `#!citecollections`, `#!citedata`).

## Output options

None.

## Links

The same as `physical-text.html`.

## Code

`src/tokenize.js` (tokens, with their offsets in the passage), `src/metrical-slots.js` (`syllableSlots`, `alignTokens`, `slotLabel`, `lineSlots`; tests in `test/metrical-slots.test.js`: in release 2026f every token of every line of the Venetus A that the rules scan has a position, in both editions), `src/scansion-data.js` (`scansionRecords`, `recordReading`) and the SLOTS parts of `src/apps/physical-text/app.js` (`<body data-slots="true">`).

## Layout

Same layout as physical-text.html: the release status is a small muted line (no box), the choices (including the Diacritics menu) flow in one row, and the Passage box is compact with its Show button beside it.
