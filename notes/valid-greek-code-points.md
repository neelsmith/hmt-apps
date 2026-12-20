# Code points that count as valid in HMT Greek text

How hmt-apps decides whether a character in a text of the release is valid. 318 code points in 7 Unicode blocks (block boundaries from Unicode 13.0.0).

## Where the list comes from

- The editors' list is `validchars.md` (a Markdown list with one table per Unicode block; not in the repository, and no copy is in `scratch/` now).
- `scripts/valid-chars.js` turns it into `src/valid-chars.js` (`VALID_RANGES`, ranges in code point order); that file is generated, not edited.
- `src/charusage.js` adds `RELEASE_ONLY_VALID` (U+0060, the grave accent) and offers `isValidChar(cp)`. The grave accent is not in the XML editions; it marks content of `rs` elements tagged as a word.
- Used by `charusage.html` (flags invalid characters) and `mom-problems.js` (the "invalid characters" count of `hmt-mom` apps, for diplomatic and normalized texts).
- Validity is a property of a single code point, as written. Text is not normalized first, so a base letter followed by a combining mark (U+0300–036F) is invalid because the combining mark is not on the list.

## Valid code points by block

### Basic Latin (U+0000–U+007F): 9 of 128

- U+0020 SPACE
- U+0027 APOSTROPHE
- U+002B PLUS SIGN
- U+002C COMMA
- U+002E FULL STOP
- U+003A COLON
- U+005E–U+005F (CIRCUMFLEX ACCENT … LOW LINE)
- U+0060 GRAVE ACCENT

### Latin-1 Supplement (U+0080–U+00FF): 1 of 128

- U+00B6

### Greek and Coptic (U+0370–U+03FF): 70 of 144

- U+037E GREEK QUESTION MARK
- U+0386 GREEK CAPITAL LETTER ALPHA WITH TONOS
- U+0388–U+038A (GREEK CAPITAL LETTER EPSILON WITH TONOS … GREEK CAPITAL LETTER IOTA WITH TONOS)
- U+038C GREEK CAPITAL LETTER OMICRON WITH TONOS
- U+038E–U+03A1
- U+03A3–U+03CE (GREEK CAPITAL LETTER SIGMA … GREEK SMALL LETTER OMEGA WITH TONOS)

### Greek Extended (U+1F00–U+1FFF): 213 of 256

- U+1F00–U+1F15 (GREEK SMALL LETTER ALPHA WITH PSILI … GREEK SMALL LETTER EPSILON WITH DASIA AND OXIA)
- U+1F18–U+1F1D (GREEK CAPITAL LETTER EPSILON WITH PSILI … GREEK CAPITAL LETTER EPSILON WITH DASIA AND OXIA)
- U+1F20–U+1F45 (GREEK SMALL LETTER ETA WITH PSILI … GREEK SMALL LETTER OMICRON WITH DASIA AND OXIA)
- U+1F48–U+1F4D (GREEK CAPITAL LETTER OMICRON WITH PSILI … GREEK CAPITAL LETTER OMICRON WITH DASIA AND OXIA)
- U+1F50–U+1F57 (GREEK SMALL LETTER UPSILON WITH PSILI … GREEK SMALL LETTER UPSILON WITH DASIA AND PERISPOMENI)
- U+1F59 GREEK CAPITAL LETTER UPSILON WITH DASIA
- U+1F5B
- U+1F5D GREEK CAPITAL LETTER UPSILON WITH DASIA AND OXIA
- U+1F5F–U+1F7D
- U+1F80–U+1FB4 (GREEK SMALL LETTER ALPHA WITH PSILI AND YPOGEGRAMMENI … GREEK SMALL LETTER ALPHA WITH OXIA AND YPOGEGRAMMENI)
- U+1FB6–U+1FBC
- U+1FC2–U+1FC4 (GREEK SMALL LETTER ETA WITH VARIA AND YPOGEGRAMMENI … GREEK SMALL LETTER ETA WITH OXIA AND YPOGEGRAMMENI)
- U+1FC6–U+1FCC
- U+1FD2–U+1FD3 (GREEK SMALL LETTER IOTA WITH DIALYTIKA AND VARIA … GREEK SMALL LETTER IOTA WITH DIALYTIKA AND OXIA)
- U+1FD6–U+1FDB (GREEK SMALL LETTER IOTA WITH PERISPOMENI … GREEK CAPITAL LETTER IOTA WITH OXIA)
- U+1FE2–U+1FEC (GREEK SMALL LETTER UPSILON WITH DIALYTIKA AND VARIA … GREEK CAPITAL LETTER RHO WITH DASIA)
- U+1FF2–U+1FF4 (GREEK SMALL LETTER OMEGA WITH VARIA AND YPOGEGRAMMENI … GREEK SMALL LETTER OMEGA WITH OXIA AND YPOGEGRAMMENI)
- U+1FF6–U+1FFC

### General Punctuation (U+2000–U+206F): 2 of 112

- U+2021 DOUBLE DAGGER
- U+2051 TWO ASTERISKS ALIGNED VERTICALLY

### Miscellaneous Symbols (U+2600–U+26FF): 22 of 256

- U+263E–U+2653

### Supplemental Punctuation (U+2E00–U+2E7F): 1 of 128

- U+2E0C LEFT RAISED OMISSION BRACKET

## Observations

- Greek letters are valid only as the precomposed characters of Greek and Coptic and Greek Extended. Combining marks (U+0300–036F, including macron U+0304, breve U+0306 and diaeresis U+0308) are not valid.
- Within Greek Extended, the precomposed alpha with macron or breve (U+1FB0, U+1FB1) is valid, but the iota and upsilon counterparts (U+1FD0, U+1FD1, U+1FE0, U+1FE1) are not. Checked with `isValidChar`: U+1FB1 true, U+1FD1 false, U+1FE1 false.
- Outside Greek: space, apostrophe, plus, comma, full stop, colon, circumflex accent, low line, grave accent, pilcrow, Greek question mark, double dagger (U+2021), U+2051, the astronomical and zodiac symbols of U+263E–2653 (last quarter moon through Pisces), and U+2E0C.
