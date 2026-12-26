# stringformeter.html — string for meter

Version 0.1.0. The inverse of `meterforstring.html`: enter a metrical position and see the words of the scanned *Iliad* lines of one manuscript that lie there.

## Behaviour

- Search box: a single position (`3.2`, foot.syllable) or a range (`3.2-5.2`; a hyphen or an en dash). A foot is 1–6, a syllable 1–4; anything else shows a message (`parseSlotQuery`, `src/string-for-meter.js`).
- A single position has four modes (radio buttons, `begins with` is the default): the word **begins with** the syllable at that position, **ends with** it, **follows** it (begins with the next syllable of the line) or **precedes** it (ends with the syllable before it). *Follows* and *precedes* go by the order of the syllables in the line, so they differ from `begins`/`ends` at a neighbouring id where a foot has a different number of syllables (`3.2` is followed by `3.3` or by `4.1`). A range matches the words that begin at its first position and end at its last; the modes are disabled for a range. A position a line does not have (`3.3` in a spondee) matches nothing in that line.
- Manuscript menu: the versions of the *Iliad* that have at least one accepted scansion, the Venetus A to start with. The scanned lines of a manuscript (`scannedLine`: the tokens of a line with their syllables, from `lineSlots`) are made when it is first searched, in pieces so that the page stays alive (about a second and a half for the Venetus A); lines whose accepted scansion is of a different text are left out.
- Results in the left column grouped under the word (folded, as the string search groups tokens), as folding blocks like `stringsearch.html`. Each row: the metrical position of the word in bold, the passage in parentheses (a link), the page, and the line around the word with the word marked.
- Choosing a row shows the page as `meterforstring.html` shows it: scanned *Iliad* lines (as `scansion.html`), the syllables of the matching words shaded; scholia as plain text. A checkbox shows caesura markers.
- Location hash `#q=<position or range>&mode=<mode>&m=<version URN>[&p=<passage>]`.

Logic and tests: `src/string-for-meter.js`, `test/string-for-meter.test.js`.

- **Sort words** menu: alphabetically (the default, ignoring accents and breathings) or by count (most lines first, ties alphabetical). Changing it re-orders the list without searching again, and keeps the chosen passage (its group opens); `&sort=count` is in the hash when it is not the default.
