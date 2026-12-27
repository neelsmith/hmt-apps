# metersurvey.html — meter survey

Version 0.1.0. A survey of where words begin in the scanned lines of the *Iliad*, in one manuscript at a time.

## Behaviour

- A menu offers the manuscripts that have at least one accepted scansion (Venetus A to start with). The survey runs at once, with no query; the scanned lines are read in pieces (`scannedLines`, as in `metercounts.html`).
- **Chart 1:** one bar per metrical slot (`1.1` … `6.2`, in metrical order, X axis) with the number of words that begin at that slot (Y axis). A word is counted at the slot of its first syllable (`wordsBySlot`, `slotCounts`; the positions come from `scannedLine` in `src/string-for-meter.js`). A line can give two words to one slot (a syllable that ends one word and begins the next), so a slot can have more words than there are lines.
- **Chart 2:** clicking a bar (or Enter/Space on it; arrow keys move between bars) shows a second chart under the first: the lemmata of the words that begin at that slot, most frequent first, the top 40 by default (a number box changes it). The note says how many words could not be matched to the lemmatization.
- The lemmata come from the lemmatization data (`lemmata-current.cex`), read in the background as in `lemmatizedsearch.html` (a progress line shows; the first chart does not wait for it). A saved copy can be dropped on the page, or chosen with the file box (the release and the lemmatization are told apart by their first lines). `lemmaTokensByLine` collects the lemmatized tokens of the chosen manuscript's *Iliad* by line; `lemmaAtStarts` finds each in the text of its line with `locateToken` (token number, else string) and gives the lemma at each word start; a word of chart 1 takes the lemma that starts where it does.
- **Words of a lemma:** clicking a lemma bar (Enter/Space on it from the keyboard) opens, under the charts, a display like `meterforlemma.html`: the words of that lemma that begin at the chosen slot, grouped under their written forms (`formsOfWords`, most frequent first; folding blocks, a single form opens by itself, 60 rows at a time). A row is the bold metrical range of the word (from `meterForMatches` in `src/meter-for-string.js`), the passage link in parentheses, version and page, and then the full text of the line with the word marked (unlike `meterforlemma.html`, which shows the word on the hexameter template). Choosing a row shows its page on the right as `scansion.html` draws it, with only the syllables of that word shaded; a checkbox shows the caesura markers. Only the words at the chosen slot are listed, not every word of the lemma.
- Location hash `#m=<manuscript version URN>[&s=<slot>[&l=<lemma>[&p=<passage>]]]`.

## Code

`src/meter-survey.js` (also `wordsByLemma`, `formsOfWords`); tests `test/meter-survey.test.js`. Reuses `src/lemmata.js`, `src/meter-for-lemma.js` (`iliadVersionIndexes`) and `niceTicks` from `src/stringcounter.js`.
