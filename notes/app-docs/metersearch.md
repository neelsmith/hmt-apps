# metersearch.html

Search the scanned lines of the *Iliad* for tokens by the quantities of their syllables.  Modelled on `stringformeter.html` (same page layout, manuscript menu, words grouped and unfolded to passages, scansion display on the right with the chosen word's syllables marked) but the query is a quantity pattern, not a metrical position.

## Query
`-` is a long syllable, `u` a short one (also accepted: en/em dash, minus, `_`, `¯` for long; `U`, `⏑`, `˘` for short; white space ignored). `-u` is a token of two syllables, long then short (Μῆνιν, Iliad 1.1).  A token matches if its syllables, as scanned *in that line of that manuscript*, have exactly the pattern: the whole token, the same number of syllables. `uu--` matches Ἀχιλῆος in 1.1 (final anceps `x` counts as long); `--uu-` matches Πηληϊάδεω in 1.1 (five syllables in the line, although six might be expected from the word alone).  No wildcards.

## Code
- `src/meter-search.js`: `parsePattern`, `tokenPattern`, `tokensWithPattern`, with tests in `test/meter-search.test.js`.
- `src/string-for-meter.js`: `scannedLine` gained `quantities` (the `q` of each syllable).
- `src/apps/metersearch/`: the page; location hash `#q=<pattern>[&m=<version>][&sort=count][&p=<passage>][&tok=<word>]`.

A token whose syllables are shared with a neighbouring token (elision, `δ' ἰφ`) has that whole shared syllable in its pattern.
