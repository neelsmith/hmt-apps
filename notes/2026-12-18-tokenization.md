# Tokenization (2026-12-18)

`src/tokenize.js` (shared, pure; tests in `test/tokenize.test.js`) divides the passages of an edition into tokens with canonical ids, and gives a CTS text cited to the token.

## Rules

- Two types, `lexical` and `punctuation`. White space (`\s`, `\p{Z}`, so also U+2002 and U+00A0) separates tokens and is not part of any.
- Lexical characters: Unicode letters, combining marks and digits (`\p{L}`, `\p{M}`, `\p{N}`), plus `+` `_` `^`, U+2E0C and the apostrophe U+0027 (`LEXICAL_EXTRA`). A run of them is one token.
- The backtick U+0060, which the scholia use to mark a quoted letter or word, is **omitted** (2026-12-29): like white space it separates tokens, but it is no token, has no id and is not counted (`τοῦ `ἔξω` ἐπι` has three lexical tokens, `ἔξω` without backticks). It is `OMITTED_CHARS` in `src/tokenize.js`; `tokenizeGreek` (`lemmata.js`), `metrical-slots.js` and `orthography.js` follow it. Token numbers of data made before this change counted the backticks; `locateToken` also tries that numbering.
- Every other non-space character is a punctuation token of its own (so `ὅ,τι` is `t1` `t1a` `t2`). The Greek elision apostrophe U+0027 is lexical: `δ'` is one token, `t1`.
- Ids are made within each citable passage: lexical tokens `t1`, `t2`, ...; punctuation takes the id of the preceding lexical token plus letters (`t3a`, `t3b`, ... `t3z`, `t3aa`, ...). Punctuation before the first lexical token is `t0a`, `t0b`, ...
- The type is in the id: `t<n>` lexical, anything longer punctuation.

## The token texts

- The exemplar of an edition gets `-tokens`: `…tlg0012.tlg001.msA.diplomatic:` gives `…tlg0012.tlg001.msA.diplomatic-tokens:`, and `normalized` gives `normalized-tokens`. Passage references gain the token id: `1.1.t1`. A scholion (cited as `1.28.lemma`, `1.28.comment`) gives `1.28.lemma.t1`, `1.28.comment.t1`.
- Diplomatic texts are tokenized from `raw` (the release's text), so the "Diacritics" menu never changes the tokens.
- API: `tokenizePassage(text)`, `tokenizeEdition(textIndexEntry)`, `tokenizeAll(textIndex)`, `tokenCtsData(tokenText)` (lines for a `#!ctsdata` block), `tokenTextUrn(urn)`, `isLexicalChar`, `alphaSuffix`.

## Release 2026f

24 token texts (698,574 lexical and 117,732 punctuation tokens). In every edition the tokens of a passage, joined, equal the passage without white space (tested). The first token of Venetus A Iliad 1.1 is `…msA.diplomatic-tokens:1.1.t1|Μῆνιν`.

## Open decisions

- Only U+0027 is lexical. Other characters the data uses for elision or quotation (’ U+2019, ᾽ U+1FBD, ᾿ U+1FBF, ‘ U+2018) are punctuation. (The backtick is omitted, see above.)
- Punctuation before the first lexical token (`t0a`): the id scheme has no token to attach to.
- No catalog rows are generated for the token texts yet.
