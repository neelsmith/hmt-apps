# charusage.html — Character usage

## Summary

Version 0.2.2. Counts every Unicode code point in the diplomatic and normalized texts of a release, as written (nothing is folded or normalized; spaces and punctuation count), and flags the code points that are not in the list of characters valid in the Greek texts of the project. Select a character to list the passages where it occurs.

## User options and display

- **Texts**: *Diplomatic and normalized* (the default), *Diplomatic* or *Normalized*. The valid-set check follows this choice.
- **Only characters outside the valid set** (checkbox): lists only the invalid rows.
- A banner above the table counts the invalid code points and their occurrences (naming the first twelve), or confirms in green that every code point counted is valid.
- A summary line gives the number of distinct code points, the total count, and the number of passages and texts counted.
- The table has a row per code point: **Character**, **Count**, **Code point** (`U+03BD`) and **Name** (the Unicode name). The **Count** and **Code point** headings sort the table (ascending or descending; the default is code point ascending, count descending). Invalid rows have a red bar, pink background and bold red text. A combining mark is shown on a dotted circle, a control character by its control picture, and any other space or invisible character as ∅.
- Selecting a row (click, or Tab and Enter) opens a panel listing the passages where the character occurs, 60 at a time (**Show more**), each with the kind of text (diplomatic or normalized) and, when the character occurs more than once in it, ×count. Hovering or tabbing to a passage shows its text with the character highlighted. Selecting the row again closes the panel.
- When the address limits the count (`page` or `text`), a note says what is counted and has a button to count everything.
- No **Quantity marks** switch: characters are counted as they are in the release.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags. The address follows the table, so bookmarks work.

- `kind` — `both` (default), `diplomatic` or `normalized`.
- `sort` — `code` (default) or `count`.
- `order` — `asc` or `desc` (default: ascending by code point, descending by count).
- `invalid` — `1` (or `true`) lists only the characters outside the valid set.
- `char` — the selected character: `U+03BD`, bare hex (`03bd`) or the character itself; the panel opens with its passages.
- `page` — a CITE2 URN: the collection-level URN of a codex (`urn:cite2:hmt:msA.v1:`) counts only the passages the DSE records put on some page of that codex; a page URN (`urn:cite2:hmt:msA.v1:12r`) only those on that page. A passage counts when a DSE record gives its version and reference (a scholion's `.lemma` or `.comment` part is ignored) with that page as `surface`, in every exemplar of it. A value that is neither a codex nor a page of the release is reported and ignored.
- `text` — a CTS URN: counts the passages on the pages the DSE indexes that text to (like `page`, every passage the DSE puts on those pages is counted, not only the named one). It may name a work (every version), a version (`…tlg0012.tlg001.msA:`) or an exemplar (`…msA.diplomatic:`), with or without a passage; a passage may be a book (`…msA:1`), a passage (`…msA:1.5`) or a range in numeric order (`1.5-2.10`, `1-3`). If the URN names `diplomatic` or `normalized`, only that kind is counted. With `page` as well, the passages counted are those on the pages `page` names that `text` is also indexed to. A URN that no DSE record matches gives a warning and is ignored.

## Data sources

- `#!ctsdata`: the passage text; the kind of each passage (diplomatic or normalized) is read from its URN.
- `#!ctscatalog`: the names of the texts in the passage lists.
- `#!citerelationset`: the DSE (`urn:cite2:hmt:hmtdse.v1:all`), for the `page` and `text` filters; `#!datamodels`, `#!citecollections` and `#!citedata`: the codices and their pages.
- `#!citelibrary`: the release name in the status line.
- Built into the app, not read from the release: the list of valid code points (`src/valid-chars.js`, generated from the project's list of valid characters; the grave accent U+0060 is accepted in addition, since a release uses it to mark text tagged as a word), the Unicode names of the characters of the release texts (`src/unicode-names.js`, Unicode 13.0.0; a character that is not in the table is shown without a name) and the Unicode blocks (`src/unicode-blocks.js`).
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.
- A dropped or chosen release is named in the header (*Release: name*) and carried to the apps this one's links open (plain clicks only).

## Output options

None.

## Links

- **Passages:** an *Iliad* passage in the list links to `physical-text.html?text=<passage URN>` (the URN of the exemplar as it is, so the reader opens that text), in a new tab. Next to it a small **in codex** link goes to `manuscripts.html?text=<passage URN>`.
- Any other passage (a scholion, another text) links only to `manuscripts.html?text=<passage URN>`.
- `hmt-mom.html` and `hmt-mom-archive.html` link here with `page=<codex URN>` (for a whole codex) or `page=<page URN>`.
- Links are relative (`manuscripts.html?…`) by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The choice is remembered where the browser allows. The home and Docs links in the header are always absolute.
