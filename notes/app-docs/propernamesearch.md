# propernamesearch.html — Proper names

## Summary

Version 0.4.0. Finds the passages where a personal, geographic or ethnic name of the HMT indexes occurs, and shows the page of a chosen passage with the names marked.

## User options and display

- **Kind of name**: *Personal names*, *Geographic names* or *Ethnic names*; **Find a name…** narrows the **Name** menu.
- **diplomatic** or **normalized** text.
- Passages with the chosen name are listed; choosing one shows its page, with the names of all kinds marked in colours (person, place, ethnic group; the selected name highlighted). Clicking a name in the page searches for it.
- Header menu **Diacritics**: how the extra diacritics `_` (macron), `^` (breve) and `+` (diaeresis) are shown in diplomatic texts: **Unicode** (the default: combining characters U+0304, U+0306, U+0308), **ASCII** (as encoded) or **None** (left out); normalized texts are never changed. The choice is remembered in the browser.
- Text that a release marks with backticks is shown in `<code>` elements, without the backticks.

## Optional URL parameters

`#` tags, not a query string.

- `#k=<pers|place|ethnic>&i=<name id>[&p=<passage>]` — `k` the kind, `i` the name's identifier in its index, `p` the chosen passage.

## Data sources

- `#!citedata` and `#!citecollections`: the name indexes (`urn:cite2:hmt:persnameindex.v1:all`, `urn:cite2:hmt:placenameindex.v1:all`, `urn:cite2:hmt:ethnicgroupindex.v1:all`), tying each name to passages.
- `#!ctscatalog` and `#!ctsdata`: the passages; `#!citerelationset` (DSE) and the codex blocks, for the page view.
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.
- A dropped or chosen release is named in the header (*Release: name*) and carried to the apps this one's links open (plain clicks only).

## Output options

None.

## Links

- The page view links the page and its passages to `manuscripts.html`.
- Links are relative (`manuscripts.html?…`) by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The choice is remembered where the browser allows. The home and Docs links in the header are always absolute.
