# stringsearch.html — String search

## Summary

Version 0.3.2. Finds the passages of the *Iliad* and the scholia that contain a string of Greek letters, ignoring accents, breathings, capitals and punctuation, and shows the manuscript page of a chosen passage with the matches marked.

## User options and display

- A search box for Greek letters, without accents, and a **Search** button; the string must have at least two letters.
- **Where to search**: *all texts*, *Iliad* or *scholia*. **Text searched and shown**: *diplomatic* or *normalized*.
- The matching passages are listed in groups, one per word token that contains the string (a token is a word as folded for the search), each with a count; each group shows 60 passages at a time (**Show more**).
- Choosing a passage shows its page in a pane beside the list, with the matches marked.
- Header menu **Diacritics**: how the extra diacritics `_` (macron), `^` (breve) and `+` (diaeresis) are shown in diplomatic texts: **Unicode** (the default: combining characters U+0304, U+0306, U+0308), **ASCII** (as encoded) or **None** (left out); normalized texts are never changed. The choice is remembered in the browser.
- Text that a release marks with backticks is shown in `<code>` elements, without the backticks.

## Optional URL parameters

The search apps use `#` tags, not a query string.

- `#q=<string>&s=<all|iliad|scholia>&t=<diplomatic|normalized>[&p=<passage>]` — `q` the string, `s` where to search, `t` the text, `p` the chosen passage. The address follows the search, so a link repeats it.

## Data sources

- `#!ctscatalog` and `#!ctsdata`: the passages searched.
- `#!citerelationset`: the DSE (`urn:cite2:hmt:hmtdse.v1:all`), to place the passages on pages; `#!datamodels`, `#!citecollections` and `#!citedata`: the codices and pages.
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.
- A dropped or chosen release is named in the header (*Release: name*) and carried to the apps this one's links open (plain clicks only).

## Output options

None.

## Links

- The page view links the page and its passages to `manuscripts.html` (`page=` and `text=`), as the readers do.
- Links are relative (`manuscripts.html?…`) by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The choice is remembered where the browser allows. The home and Docs links in the header are always absolute.

## Folding results

The word-form groups of the results fold like the lemmata of `lemmatizedsearch.html`: closed to start with (open if there is only one group, or it holds the chosen passage), with "Expand all" / "Collapse all" (at most 30 opened at once); the passages of a group are listed when it is first opened.

## Order of results (Blackwell sort)

The word forms (lemmata, in `lemmatizedsearch.html`) are listed in three categories: 1) the form that is the search string (ignoring case, accents and breathings), 2) forms that begin with it, 3) forms that contain it but do not begin with it; alphabetical (ignoring accents and breathings) within each. `blackwellCategory` and `blackwellCompare` in `src/stringsearch.js`, used by `groupByToken` and `searchLemmata`.
