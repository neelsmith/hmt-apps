# textsearch.html — Text search

Unifies `stringsearch.html` and `lemmatizedsearch.html`. A **Search by** choice, **lemma** (the default) or **string**, with one search box.

- **lemma**: as `lemmatizedsearch.html`: the lemmata that contain the string (accents, breathings and capitals ignored; at least two letters), each unfolding to its forms and tokens; choosing a token shows its page with the token marked. Needs the lemmatization data as well as the release (loading panel, version comparison and "lemmata-current"/"lemmata-releases" handling as in that app).
- **string**: as `stringsearch.html`: the passages of the *Iliad* and the scholia that contain the string, grouped under the word forms that contain it; the choices **all texts / Iliad / scholia** and **diplomatic / normalized** appear only in this mode. The Diacritics menu of the header applies to this mode's diplomatic text.

The string search is enabled as soon as the release is read, without waiting for the lemmatization data (which is large); the lemma search is enabled when both are in. If the lemmatization cannot be loaded, the string search still works. Changing the choice empties the results and repeats a search in the box in the other way.

## Address (hash)
Lemma: `#q=<string>[&l=<lemma>][&o=<token URN without urn:cts:>]`. String: `#q=<string>&s=<all|iliad|scholia>&t=<diplomatic|normalized>[&p=<passage>]&by=string`. An address with `s` or `t` but no `by` is also read as a string search, so old `stringsearch.html` hashes still work.

Code: `src/apps/textsearch/` (and `restrictToVersion` in `src/lemmata.js`, tested) (its app.js is the two apps' code side by side, the functions of each prefixed `s`/`l`); no new shared module, so no new unit tests.

## Manuscript menu
**Manuscript**: "All manuscripts" (default) or one text of the catalog that has passages in the release (labelled as in the catalog, e.g. "Iliad — Venetus A …", so the Iliad text and the scholia of one codex are separate entries). It limits both ways of searching: a string search keeps the passages of that version; a lemma search keeps only the tokens of that version (`restrictToVersion`, which also drops the lemmata left with none, and the counts and forms follow). The summary line names the manuscript. Address: `&ms=<version URN>` is added to either kind of hash when one is chosen; changing the menu repeats the search.
