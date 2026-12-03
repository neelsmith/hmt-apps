# charusage.html — Character usage

## Summary

How often each Unicode code point occurs in the diplomatic and normalized texts of a release, as a table that can be sorted by code point number or by count; select a row to list the passages where the character occurs. Code: `src/charusage.js` and `src/apps/charusage/`.

## User options and display

- **Texts:** *Diplomatic and normalized* (the two added together; the default), *Diplomatic* or *Normalized*.
- A summary line gives the number of distinct code points, the number of occurrences, and the passages and texts counted.
- The table has four columns, left to right: **Character**, **Count**, **Code point** (`U+03B1`; hover for the decimal number and the Unicode block, e.g. `945 decimal · Greek and Coptic`; the heading of the passage panel has the same hover) and **Name** (the name in the Unicode specification, e.g. `GREEK SMALL LETTER ALPHA`; a character the name table lacks shows *(name not in table)*). Click the heading **Code point** or **Count** to sort by it; a second click reverses the order (arrow in the heading). It opens sorted by code point, ascending; a first click on Count sorts from the most to the least used (ties are in code point order).
- A combining mark is shown on a dotted circle (◌); a space of any kind as ␣, a control character by its control picture, any other invisible character as ∅.
- Every passage of every text whose exemplar is `diplomatic` or `normalized` is counted (*Iliad*, scholia and other texts), exactly as written in the release: spaces, punctuation and Markdown marks such as backticks count; nothing is folded, trimmed or normalized. Code points are counted, not UTF-16 units, so characters outside the Basic Multilingual Plane count once.
- **Selecting a row:** click a row (or Tab to it and press Enter or Space) to select it; clicking it again unselects it. A panel beside the table (below it on a narrow screen) names the character (with its name) and lists the passages where it occurs, in the texts chosen (with both kinds, a passage appears once for each exemplar), in the order of the release: the text (*work title — version label*), the reference, the exemplar, and `×N` when the character occurs more than once in it. 60 passages are listed at a time, with a **Show more** button. Changing the choice of texts keeps the selected character.
- **Hover** over (or Tab to) a passage in the list to see its text in a tooltip with every occurrence of the character highlighted (a long text is cut around the first occurrence). Escape closes the tooltip. Passage text here is shown as it is in the release (backticks are not turned into code spans).
- **Filtering by page:** with a `page` parameter a line above the summary says which passages are counted (e.g. "Only passages the DSE records put on a page of *Venetus A manuscript* (65,570 passages)"), and a **Count all texts** button removes the filter. Summary, table, selected character and passage list then cover only those passages. A `text` works the same way (the line names the pages the DSE indexes it to, and the exemplar if one is named). A `page` that is neither a codex nor a page of the release gives a warning in that line, and all texts are counted.

## Valid characters

The code points valid in the Greek texts of the project are listed in `scratch/validchars.md` (a table per Unicode block, each row a code point or a range). `node scripts/valid-chars.js scratch/validchars.md > src/valid-chars.js` turns that list into the table the app uses; run it again whenever the list changes. One code point is allowed in addition: the grave accent (U+0060), which is not valid in the XML editions (so not in the editors' list) but marks `rs` content tagged as a word as word in releases (`RELEASE_ONLY_VALID` in `src/charusage.js`). Any code point counted that is not in the list is flagged:

- a banner above the table, in the same pink background and red text as the invalid rows, counts the invalid code points and their occurrences (and names the first twelve), or confirms in green that all are valid;
- each invalid row has a red bar, a pink background and bold red character, count and code point (hovering the code point also says it is not in the valid set);
- the checkbox **Only characters outside the valid set** lists only the invalid rows.

The check follows the texts chosen (and a `page` filter), so with *Diplomatic* chosen only characters of the diplomatic texts are judged.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags. The address follows the table, so bookmarks work.

- `kind` — `both` (default), `diplomatic` or `normalized`.
- `sort` — `code` (default) or `count`.
- `order` — `asc` or `desc` (default: ascending by code point, descending by count).
- `page` — a CITE2 URN: a collection-level URN of a codex (`urn:cite2:hmt:msA.v1:`) counts only the passages the DSE records put on some page of that codex; a page URN (`urn:cite2:hmt:msA.v1:12r`) only those on that page. A passage counts when a DSE record gives its version and reference (a scholion's `.lemma` or `.comment` part is ignored) with that page as `surface`, in every exemplar of it. Without `page`, all texts are counted.
- `invalid` — `1` lists only the characters outside the valid set.
- `text` — a CTS URN: counts the passages on the pages that the DSE indexes that text to (like `page`, every passage the DSE puts on those pages is counted, not only the named one). It is read as `textScope` in `src/scope.js` reads it: a work (every version of it), a version (`…tlg0012.tlg001.msA:`) or an exemplar (`…msA.diplomatic:`), with or without a passage; a passage may be a book (`…msA:1`, which does not include book 10), a passage (`…msA:1.5`), or a range in numeric order (`1.5-2.10`, `1-3`). If the URN names `diplomatic` or `normalized`, only that kind is counted; without an exemplar both are. With `page` as well, the passages counted are those on the pages `page` names that `text` is also indexed to. A URN that no DSE record matches gives a warning and is ignored.
- `char` — the selected character: `U+03BD`, bare hex (`03bd`) or the character itself; the panel opens with its passages.

## Data sources

- `#!ctsdata`: the passage text; the exemplar of each passage is read from its URN (`….diplomatic:` / `….normalized:`).
- `src/unicode-blocks.js`: the Unicode blocks (ranges and names, Unicode 13.0.0), generated by `perl scripts/unicode-blocks.pl > src/unicode-blocks.js` from Perl's Unicode database. A code point in no block of the table (a later Unicode version) is shown without one.
- `#!ctscatalog`: the names of the texts in the passage list.
- `#!citerelationset`: the DSE (`urn:cite2:hmt:hmtdse.v1:all`), for the `page` filter; `#!datamodels`, `#!citecollections` and `#!citedata`: the codices and their pages.
- `#!citelibrary`: the release name in the status line.
- `src/unicode-names.js`: the Unicode names of the characters of the release texts. It is not in the release: it is generated by `python3 scripts/unicode-names.py <release.cex> > src/unicode-names.js` (control characters get `<control>`), and a character that a later release adds is shown without a name until the table is made again from that release.
- The release (`hmt-current.cex`) is fetched when the page opens; if that fails, a saved copy can be dropped on the page or chosen with the file picker.
- **Dropped release:** a release file dropped on the app (or chosen with its file picker) is carried to the apps its links open, so they use it instead of the default release; its name shows in the header as *Release: name*. Plain clicks only; see `notes/links.md`.

## Output options

None.

## Links

- **Passages:** an *Iliad* passage in the list links to `iliad-scholia.html?text=<passage URN>`, with the URN of the exemplar as it is (`….diplomatic:1.1`, so the reader opens that text), in a new tab. Next to it a small **in codex** link goes to `codices.html?text=<passage URN>` (the version-level URN with the reference).
- Any other passage (a scholion, another text) links only to the codices app (`?text=<passage URN>`), since `iliad-scholia.html` reads the *Iliad*.
- **Relative links:** the addresses above are relative (`codices.html?…`), so the target is found in the same folder or on the same site. The header checkbox **Relative links** (on by default) makes them go to `https://neelsmith.github.io/hmt-apps/…` instead. See `notes/links.md`.
