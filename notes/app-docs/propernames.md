# propernames.html — Forms of proper names

## Summary

How often each personal, geographic and ethnic name is written in each form in the texts of a release, ignoring accents, breathings and other diacritics, grouped by the name's id; select a count to list the passages of that form. Code: `src/nameforms.js`, `src/scope.js` and `src/apps/propernames/`.

## User options and display

- **Names:** *All* (the default), *Personal*, *Geographic* or *Ethnic*. **Order:** *By name* (by label, the default) or *By count* (the names with most occurrences first). **Find** keeps the names whose label (accents and capitals ignored), id or any form contains what you type.
- A summary line gives the number of names, forms and occurrences shown, and notes index rows that give no form, index rows that repeat another exactly (counted once), and rows that name an entity not in the release (skipped).
- The table has a bold row for each name (its label; its kind, id and description in grey; the count of all its occurrences) followed by a row for each form of the name, most frequent first. A form is shown by its commonest spelling as written in the release; when the form is written in more than one way (`Διὸς`, `Δῖος`), the other spellings follow in grey with their counts. Hover over a form for its folded spelling.
- **Folding:** forms are compared without combining marks (accents, breathings, iota subscript and so on), without difference of case, and with final `ς` the same as `σ`. Nothing else is folded: `Ἀχιλλεύς` and `Ἀχιλεύς` are different forms.
- **Counts:** each index row that gives a form is one occurrence. A form that occurs twice in a passage is indexed twice (`…:1.5@Διὸς[1]`, `…:1.5@Διὸς[2]`) and counted twice. An index row with no form (a release from before the forms were indexed) is counted under *form not indicated*. A name whose record redirects to another is counted under the id it redirects to.
- **Selecting a count:** click a count (or Tab to it and press Enter) to list the passages. A name's own count lists the passages of all its forms; a form's count only its form's. Clicking the selected count again clears it. A panel beside the table (below it on a narrow screen) gives the name, the number of occurrences and passages, and the passages in the order of the release, each as the text and its reference (*Iliad — Venetus A 1.5*), the form as written (with `[2]` for a second occurrence) and, for the *Iliad*, a small **in codex** link; 60 at a time, with **Show more**.
- **Hover** over (or Tab to) a passage in the list to see its diplomatic text, with the form marked (the exact occurrence the index gives, so the second `Διὸς` of a passage marks the second one). If the form is not found in the diplomatic text the normalized text is tried, and if it is in neither the tooltip says so. Escape closes it.
- **Limiting by page or text:** with `page` or `text` a line above the summary says which occurrences are counted, and a **Count all names** button removes the limits. A value that is not a codex, page or CTS URN is named in the line and ignored.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags. The address follows the table, so bookmarks work.

- `kind` — `all` (default), `pers`, `place` or `ethnic`.
- `sort` — `name` (default) or `count`.
- `name` — a name selected as `kind:id` (`pers:pers8`, `ethnic:place96`); the panel opens with its passages.
- `form` — with `name`, the folded form selected (`διοσ`), or `~` for the index rows with no form. Without it all the forms of the name.
- `page` — a CITE2 URN: a collection-level URN of a codex (`urn:cite2:hmt:msA.v1:`) counts only the name occurrences in passages the DSE records put on some page of that codex; a page URN (`urn:cite2:hmt:msA.v1:12r`) only those on that page. A scholion's lemma and comment records count as one passage.
- `text` — a CTS URN limiting the passages: a text group (`urn:cts:greekLit:tlg0012:`), a work (`urn:cts:greekLit:tlg0012.tlg001:`, all its versions), a version (`urn:cts:greekLit:tlg0012.tlg001.msA:`; an exemplar URN names its version), a book (`…msA:1`), a passage (`…msA:1.5`, with the lemma and comment of a scholion) or a range of passages (`…msA:1.5-1.20`, compared by number). Scholia are limited the same way (`urn:cts:greekLit:tlg5026:`).
- With both `page` and `text` an occurrence must satisfy both.

## Data sources

- `#!citerelationset`: the name indexes `urn:cite2:hmt:persnameindex.v1:all` (`passage|person`), `urn:cite2:hmt:placenameindex.v1:all` (`passage|place`) and `urn:cite2:hmt:ethnicgroupindex.v1:all` (`passage|ethnic`). A passage is a CTS URN with an `@` extension holding the string of the name, with a number in brackets for repeated strings (`urn:cts:greekLit:tlg0012.tlg001.msA:1.5@Διὸς[2]`); the same relation sets with no extension are read as rows with no form. And the DSE (`urn:cite2:hmt:hmtdse.v1:all`), for the `page` limit.
- `#!citecollections` and `#!citedata`: the personal-name and place collections (label, description, redirects); names are matched by object id, whatever version the index writes in the URN (as in `propernamesearch.html`).
- `#!ctsdata`: the diplomatic and normalized text of the passages, for the tooltips; `#!ctscatalog`: the names of the texts; `#!datamodels`: the codices and their pages, for `page`.
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched when the page opens; if that fails, a saved copy can be dropped on the page or chosen with the file picker.
- **Dropped release:** a release file dropped on the app (or chosen with its file picker) is carried to the apps its links open, so they use it instead of the default release; its name shows in the header as *Release: name*. Plain clicks only; see `notes/links.md`.

## Output options

- **Download as CSV** (`propernames.csv`): a line for each form of each name shown (kind, id, label, folded form, spellings with counts, count), with the current kind, order and find text.

## Links

- **Passages:** an *Iliad* passage in the list links to `iliad-scholia.html?text=<passage URN>`, with the URN of the diplomatic exemplar (`….diplomatic:1.5`, so the reader opens that text), in a new tab. Next to it a small **in codex** link goes to `codices.html?text=<passage URN>` (version and reference, no exemplar), in a new tab.
- Any other passage (a scholion, another text) links only to the codices app (`?text=<passage URN>`).
- **Relative links:** the addresses above are relative (`codices.html?…`), so the target is found in the same folder or on the same site. The header checkbox **Relative links** (on by default) makes them go to `https://neelsmith.github.io/hmt-apps/…` instead. See `notes/links.md`.
