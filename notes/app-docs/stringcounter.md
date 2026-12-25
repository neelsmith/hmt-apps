# stringcounter.html — String counter

## Summary

Version 0.3.2. Counts the word tokens that contain a string of Greek letters, as a bar chart, and lists the passages of the token chosen with the page of one of them. Accents, breathings, capitals and punctuation do not matter.

## User options and display

- A search box and **Search** button (at least two letters); a **Texts** checklist (a folding list of the text versions, all searched by default); **diplomatic** or **normalized**.
- A bar chart with a bar per word token, with its count; **Fold up chart** gives the passages more room. **Sort**: alphabetically or by count. **Only words occurring at least N times**. **Show as table**.
- Clicking a bar lists the passages with that token (60 at a time); choosing one shows its page with the matches marked.
- Header menu **Diacritics**: how the extra diacritics `_` (macron), `^` (breve) and `+` (diaeresis) are shown in diplomatic texts: **Unicode** (the default: combining characters U+0304, U+0306, U+0308), **ASCII** (as encoded) or **None** (left out); normalized texts are never changed. The choice is remembered in the browser.
- Text that a release marks with backticks is shown in `<code>` elements, without the backticks.

## Optional URL parameters

`#` tags, not a query string.

- `#q=<string>&t=<diplomatic|normalized>&v=<comma-separated short version ids>&b=<bar token>&o=count&m=<minimum count>&p=<passage>`: `q` the string, `t` the text, `v` the versions searched, `b` the chosen bar, `o=count` sorts by count, `m` the minimum count, `p` the chosen passage. The address follows the search. An older `s=iliad` or `s=scholia` is still read; newly written addresses have no `s`.

## Data sources

- `#!ctscatalog` and `#!ctsdata`: the passages counted.
- `#!citerelationset`: the DSE (`urn:cite2:hmt:hmtdse.v1:all`); `#!datamodels`, `#!citecollections` and `#!citedata`: codices and pages for the page view.
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.
- A dropped or chosen release is named in the header (*Release: name*) and carried to the apps this one's links open (plain clicks only).

## Output options

- **Download CSV** saves `string-counts-<slug>.csv` (with a byte-order mark) with the columns `token`, `form`, `occurrences`, `passages`.
- **Show as table** shows the same counts on the page.

## Links

- The page view links the page and its passages to `manuscripts.html`.
- Links are relative (`manuscripts.html?…`) by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The choice is remembered where the browser allows. The home and Docs links in the header are always absolute.
