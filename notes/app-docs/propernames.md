# propernames.html — Forms of proper names

## Summary

Version 0.1.2. A table of the personal, geographic and ethnic names of the indexes of a release, each with the forms in which it is written in the texts and how often each occurs. Forms are counted ignoring accents, breathings and other diacritics, capitals and the difference between σ and ς; the spelling shown is the commonest one of the form.

## User options and display

- **Names**: *All*, *Personal*, *Geographic* or *Ethnic*. **Order**: *By name* or *By count*. **Find** (a name or a form).
- A scope note when the address limits the count, and a summary line.
- The table has a row per name (the count in bold is all its forms) and a row per form; “form not indicated” counts the index rows with no string.
- Selecting a count opens a panel of the passages (60 at a time, **Show more**); hovering over a passage shows its text with the form marked.
- Header menu **Diacritics**: how the extra diacritics `_` (macron), `^` (breve) and `+` (diaeresis) are shown in the diplomatic texts in the tooltips: **Unicode** (the default), **ASCII** (as encoded) or **None**. Forms are still found in the text as the release has it, so the choice changes only what is shown.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags.

- `kind` — `all` (default), `pers`, `place` or `ethnic`.
- `sort` — `name` (default) or `count`.
- `name` — a name as `kind:id`, selecting its row.
- `form` — a folded form of that name (`~` for “form not indicated”): opens its passages.
- `page` — a page or codex URN: counts only the occurrences in passages the DSE puts on that page or codex.
- `text` — a CTS URN: counts only the occurrences in the passages of that text (a work, version, passage or range).

## Data sources

- `#!citedata`, `#!citecollections`: the name indexes (`urn:cite2:hmt:persnameindex.v1:all`, `placenameindex.v1:all`, `ethnicgroupindex.v1:all`).
- `#!ctscatalog` and `#!ctsdata`: the passages; `#!citerelationset` (DSE) and the codex blocks for `page` and `text`.
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.
- A dropped or chosen release is named in the header (*Release: name*) and carried to the apps this one's links open (plain clicks only).

## Output options

- **Download as CSV** saves `propernames.csv` (with a byte-order mark) with the columns `kind`, `id`, `label`, `form`, `spellings`, `count`.

## Links

- A passage of the *Iliad* links to `physical-text.html?text=<passage URN>`, and other passages to `manuscripts.html?text=<passage URN>`; an *Iliad* passage also has a small “in codex” link to `manuscripts.html?text=<passage URN>`.
- `hmt-mom.html` and `hmt-mom-archive.html` link here.
- Links are relative (`manuscripts.html?…`) by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The choice is remembered where the browser allows. The home and Docs links in the header are always absolute.
