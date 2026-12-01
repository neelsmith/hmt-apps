# iliad-scholia-columns.html — *Iliad* + scholia, in columns

## Summary

Like `iliad-scholia.html` (choose a version of the *Iliad* and a passage), but the passage is shown in parallel columns: the chosen **reference** version first, then every other version of the *Iliad* that has at least one line of the passage, with the words that differ from the reference shaded. Code: `src/columns.js` (`createColumns`, pure) and `src/apps/iliad-scholia-columns/`; tests in `test/columns.test.js`.

## User options and display

- **Reference version** and, on the same line, **Text** (diplomatic or normalized; the other versions use the same kind if they have it, else their first text, and a note says so) and **Passage** (a line, a range or whole books; a range follows the reference version's order; at most 600 lines are shown). The default passage is `9.1-9.20`; the clickable examples (`9.5`, `9.1-9.20`, `9`) show several versions.
- One row per line of the reference version. A column per version that has at least one line of the passage, in the order of the version menu; a version without a given line shows "—". Versions with no line of the passage are listed in a note.
- **Differences:** each other column's line is compared with the reference's line word by word (the comparison of the interwoven editorial view, `weave`, on words separated by whitespace). **Punctuation and case are ignored**: Unicode punctuation and elision marks are dropped from a word and it is put in lower case before comparing, while accents and breathings still count; each text is shown with its own punctuation. A word that is not the reference's is shaded, with the reference's word in its tooltip (or "not in the reference"); a word the reference has and the version lacks is marked by a small raised ‸, with the missing word in its tooltip. The reference column is not marked. Each column's heading says how many lines differ.
- **Scholia** go with the version they are indexed to: a line of a version has a badge "N scholia" for the scholia whose index entry names that version's line; click it to open the scholia (lemma, comment) under the line, in that column, in the chosen kind of text.
- **Closing columns:** a **Columns:** row of checkboxes above the table (one per version, the reference's fixed) and a **×** in each other column's heading close and reopen columns; a closed column's cells are hidden and the others share the width. A closed version stays closed when the passage, text or reference changes, until the page is reloaded (not kept between visits). The summary line still counts all the versions.

- **Code spans in texts:** text a release marks with backticks (Markdown `` `like this` ``) is shown in `<code class="md">` elements, without the backticks (passage text, scholia, snippets, tooltips and popovers; `src/code-spans.js`). A backtick with no partner in its passage is shown as it is. Copied text and CSV keep the Markdown as it is.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags.

- `text` — a CTS URN: version (optionally with a text, `…msA.normalized`) and optionally a passage or range, which is shown at once, e.g. `?text=urn:cts:greekLit:tlg0012.tlg001.msA:9.1-9.20`. The address follows the passage shown.
- `page` and `image`, which iliad-scholia also takes, are not used here.

## Data sources

- `#!ctscatalog` and `#!ctsdata`: the versions, their diplomatic and normalized texts, and the scholia text.
- The commentary index (relation sets following the commentary model, `urn:cite2:cite:datamodels.v1:commentarymodel`): the scholia of each version's lines.
- Release loading as in the other apps. The release (`hmt-current.cex`) is fetched when the page opens; if that fails, a saved copy can be dropped on the page or chosen with the file picker.
- **A dropped release is carried to the apps its links open:** when you drop a release file on this app (or choose it with the file picker), its name appears in the header (*Release: name*) and the links to other apps open them with that release instead of the default one; each of them then does the same for its own links. This works for relative and GitHub Pages links alike and between local files, web servers and GitHub Pages, but only for a plain click: a middle or modifier click, or "open in a new tab" from the menu, opens the plain link and the other app loads the default release (or asks for a file). The release is passed from tab to tab with `postMessage`, nothing is stored, and the opening tab must stay open while the new tab loads (a reload of the new tab asks again, so it needs the opening tab open too). An app with no dropped release is not changed: its links open without an opener and the other app loads the default release as before. `src/release-share.js`.

## Output options

None (nothing is copied or saved).

## Links

- **Passage links:** each line number and each scholion heading links to `codices.html?text=<passage URN>`, in a new tab, as in the other apps. (There are no page headings, so no page links.)
- **Relative links:** the addresses above are relative (`codices.html?…`), so the other app is found in the same folder or on the same site, from a file or a web server. The switch **Relative links** in the header (on by default) turns this off: the links then go to the apps on GitHub Pages (`https://neelsmith.github.io/hmt-apps/…`). The setting is remembered in the browser where it lets the page keep it (on a web server it is shared by the apps; opened from files, some browsers keep it per file) and links already on the screen change when it is switched. `src/app-links.js`.
