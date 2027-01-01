# meterforlemma.html — meter for lemma

Version 0.1.0. Search the lemmata of the lemmatization data as `lemmatizedsearch.html` does, and see the *Iliad* tokens of each lemma as `meterforstring.html` shows lines.

## Behaviour

- Loading, the lemma search (at least two letters; accents, breathings, case ignored), the metadata line and the Blackwell order of lemmata are as in `lemmatizedsearch.html` (`src/lemmata.js`). The lemmatization data comes from the network (or a dropped file) and is large.
- Only the *Iliad* of one manuscript is searched. A menu offers the manuscripts that have at least one accepted scansion, the Venetus A to start with (as in `meterforstring.html`). Lemmata with no token in that manuscript's *Iliad* are not listed.
- Three levels of folding: a **lemma** (“— M tokens”) opens to the **metrical positions** of its tokens in the chosen manuscript (`4.2–5.3`, whatever the form, as in `meterforstring.html`; in metrical order, tokens with no usable scansion last in “No metrical position”; counts in parentheses), and each position opens to its **lines**. “Expand all” opens lemmata; “Collapse all” closes lemmata and positions. A single lemma, or a single position, opens by itself. `lemmaGroups`, `compareLabels` in the app.
- A line is a row as in `meterforstring.html`: bold metrical range of the token, then the passage link in parentheses, version and page, and the hexameter template with the token written in at its position. The token is located in the line with `locateToken` (the lemmatization's token number, or the string); lines with no usable scansion show a snippet and the reason.
- The right-hand column starts with a foldable bar chart (open by default) of the metrical positions of the lemma last opened: one bar per position, its height the number of tokens there (same order as the list). Clicking a bar opens that position in the left-hand column. Below the chart is the page of the chosen line: choosing a row shows its page as in `meterforstring.html`/`scansion.html`: the chosen line drawn syllable by syllable, with only the syllables of the chosen token shaded. A checkbox shows caesura markers.
- Location hash `#q=…[&l=lemma][&f=metrical range][&o=token URN][&m=manuscript version URN]`.

## Code

`src/meter-for-lemma.js` (`iliadVersionIndexes`, `tokensInVersions`, `formsOfTokens`, hash functions); tests `test/meter-for-lemma.test.js`. Meter display from `src/meter-for-string.js`.
