# lemmatizedsearch.html — Lemmatized search

## Summary

Version 0.3.1. Searches the lemmata of the lemmatization of the HMT texts (a lemma for every token of the release), lists the tokens of each matching lemma, and shows the page of a chosen token.

## User options and display

- On opening, three progress bars show the loading of the HMT release, the lemmatization data and the lemmatization metadata; the data is large and can take a minute.
- A search box (a lemma or part of one, Greek letters without accents, at least two letters; accents, breathings and capitals do not matter) and **Search**.
- Matching lemmata appear as an accordion (at most 200 lemmata; **Expand first 30**), each with its tokens (60 at a time, **Show more**). Choosing a token shows its page.
- A banner reports whether the lemmatization was made for the release in use or a different version, when they differ.
- Text that a release marks with backticks is shown in `<code>` elements, without the backticks.
- No **Diacritics** menu.

## Optional URL parameters

`#` tags, not a query string.

- `#q=<string>[&l=<lemma>][&o=<token URN without urn:cts:>]` — `q` the search, `l` the lemma opened, `o` the chosen token.

## Data sources

- The release `hmt-current.cex` (see below) for the texts, DSE and codices.
- `https://shot.holycross.edu/hmt/lemmatization/lemmata-current.cex`: the lemmatization data; `https://shot.holycross.edu/hmt/lemmatization/lemmata-releases.cex`: its metadata (which release it was made for).
- If a fetch fails, saved copies of any of the three files can be dropped on the page or chosen (several at once); each is recognised by its content.
- The release is fetched from the HMT archive on GitHub; this app has its own loader, and an opener's dropped release is not used.

## Output options

None.

## Links

- The page view links to `manuscripts.html` (`page=`, `text=`).
- Links are relative (`manuscripts.html?…`) by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The choice is remembered where the browser allows. The home and Docs links in the header are always absolute.

## Order of results (Blackwell sort)

The word forms (lemmata, in `lemmatizedsearch.html`) are listed in three categories: 1) the form that is the search string (ignoring case, accents and breathings), 2) forms that begin with it, 3) forms that contain it but do not begin with it; alphabetical (ignoring accents and breathings) within each. `blackwellCategory` and `blackwellCompare` in `src/stringsearch.js`, used by `groupByToken` and `searchLemmata`.
