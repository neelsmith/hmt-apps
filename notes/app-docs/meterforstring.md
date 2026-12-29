# meterforstring.html — meter for a string

Version 0.1.0. Searches the *Iliad* (only; the normalized text of each version, the text that was scanned) for a Greek string and shows each result line as a hexameter template with the word that has the string written in at its metrical position.

## Behaviour

- Search as in `stringsearch.html` (`src/stringsearch.js`): accents, breathings, case and punctuation are ignored; at least two letters. No choice of text or scope.
- Results are in the left column grouped under the word forms that match, as in the string search; each row has the reference, the version and page, and the meter instead of a snippet. Choosing a row shows the page on the right exactly as the string search does (`src/page-view.js`, normalized text).
- The template is `¯ ⏔ | ¯ ⏔ | ¯ ⏔ | ¯ ⏔ | ¯ ⏔ | ¯ ×`. In a foot that holds a matching word, the word's text takes the slots of its syllables and every other slot of that foot shows its quantity in this line (`¯` long, `⏑` short, `×` anceps); a foot with no matching word stays as in the template. A word that goes on into the next foot is cut at the bar, tight: `ἄ|ναξ`. Examples: `¯ ⏔ | ¯ ⏑ ἄ|ναξ ¯ | ¯ ⏔ | ¯ ⏔ | ¯ ×` (1.7), `¯ ⏔ | ¯ ⏔ | ¯ ⏔ | ¯ ἀπο|μηνί|σαντος` (9.426).
- The words are the lexical tokens (`src/tokenize.js`) that a match touches; their positions come from the accepted scansion of the line (`src/scansion-data.js`, `src/metrical-slots.js` `lineSlots`). Logic: `meterForMatches`, `feetText`, `feetJoint` in `src/meter-for-string.js`; tests `test/meter-for-string.test.js`.
- A line with no usable scansion (none accepted, or of a different text, e.g. a version other than Venetus A in rc10) is shown as the string search shows it (snippet with the match marked), with a note why there is no meter.
- Location hash `#q=…[&p=<passage>]`.

- Each row starts with the metrical range of the match in bold, then the passage (a link) in parentheses, e.g. **4.2–6.2** `(9.426)` (`label` from `meterForMatches`, an en dash as in metricalslot.html). Rows with no meter have none.

## Page display and folding results

- The page on the right is shown as `scansion.html` shows it: an *Iliad* line with an accepted scansion of its text is drawn syllable by syllable (metrical value above the text, `src/scan-view.js`); the syllables of the matching word(s) are shaded like a match in `stringsearch.html` (`matchedSyllables` in `src/meter-for-string.js`). A checkbox shows the caesura markers. Lines with no scansion, and scholia, are shown as in the string search.
- The word-form groups in the left column fold, as the lemmata do in `lemmatizedsearch.html`: closed to start with (open if there is only one, or it holds the chosen passage), "Expand all" / "Collapse all", and the rows of a group are listed when it is first opened. `stringsearch.html` folds in the same way.

- A menu offers the manuscripts (versions of the *Iliad*) that have at least one accepted scansion (`scannedVersions`, from `scansionRecords`); one is searched at a time, the Venetus A to start with. The hash has `&m=<version URN>`. A release with no scansions has nothing to search (the status line says so).

## Order of results (Blackwell sort)

The word forms (lemmata, in `lemmatizedsearch.html`) are listed in three categories: 1) the form that is the search string (ignoring case, accents and breathings), 2) forms that begin with it, 3) forms that contain it but do not begin with it; alphabetical (ignoring accents and breathings) within each. `blackwellCategory` and `blackwellCompare` in `src/stringsearch.js`, used by `groupByToken` and `searchLemmata`.

## Grouping by metrical range

(Replaces the grouping by word form described above, in this app only; `stringsearch.html` and the others still group by form.) The folding blocks in the left column are the metrical ranges of the matching words (`4.2–5.3`), whatever the form, so that all the lines where a word lies at the same place are together: a search for `λευκωλεν` in the Venetus A gives `3.2–4.3` (λευκωλένῳ, λευκώλενον, λευκώλενος…) and `4.2–5.3` separately. Blocks are in metrical order (by the slots named, then by label); lines with no usable scansion are in a last block, "No metrical position". Within a block the lines are in text order, and each row is as before (bold range, passage link in parentheses, version and page, the word on the template). A line with matching words at different positions is listed under each. The grouping needs the meter of every matching line, so it is made when the search runs (cached per line and word: a search with thousands of results, such as `ον`, takes a few seconds). The Blackwell order of forms no longer applies here, since forms are not the groups. `slotGroups`, `compareLabels` in `src/apps/meterforstring/app.js`. The summary line says how many metrical positions the lines are at.
