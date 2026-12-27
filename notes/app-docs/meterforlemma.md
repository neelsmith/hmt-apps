# meterforlemma.html — meter for lemma

Version 0.1.0. Search the lemmata of the lemmatization data as `lemmatizedsearch.html` does, and see the *Iliad* tokens of each lemma as `meterforstring.html` shows lines.

## Behaviour

- Loading, the lemma search (at least two letters; accents, breathings, case ignored), the metadata line and the Blackwell order of lemmata are as in `lemmatizedsearch.html` (`src/lemmata.js`). The lemmatization data comes from the network (or a dropped file) and is large.
- Only the *Iliad* of one manuscript is searched. A menu offers the manuscripts that have at least one accepted scansion, the Venetus A to start with (as in `meterforstring.html`). Lemmata with no token in that manuscript's *Iliad* are not listed.
- Three levels of folding: a **lemma** (“— N forms, M tokens”) opens to its distinct **forms** (written forms of its tokens, most frequent first, with counts), and each form opens to its **lines**. "Expand all" opens lemmata; "Collapse all" closes lemmata and forms. A single lemma, or a single form, opens by itself.
- A line is a row as in `meterforstring.html`: bold metrical range of the token, then the passage link in parentheses, version and page, and the hexameter template with the token written in at its position. The token is located in the line with `locateToken` (the lemmatization's token number, or the string); lines with no usable scansion show a snippet and the reason.
- Choosing a row shows its page on the right as in `meterforstring.html`/`scansion.html`: the chosen line drawn syllable by syllable, with only the syllables of the chosen token shaded. A checkbox shows caesura markers.
- Location hash `#q=…[&l=lemma][&f=form][&o=token URN][&m=manuscript version URN]`.

## Code

`src/meter-for-lemma.js` (`iliadVersionIndexes`, `tokensInVersions`, `formsOfTokens`, hash functions); tests `test/meter-for-lemma.test.js`. Meter display from `src/meter-for-string.js`.
