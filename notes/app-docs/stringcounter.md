# stringcounter.html — String counter

## Summary

How often each word form containing a Greek string occurs, as a bar chart, with the passages behind each bar.

## User options and display

- Type a Greek string (at least two letters; diacritics, capitals and punctuation do not matter) and press **Search**.
- **Texts** checklist: choose particular versions of the *Iliad* and of the scholia, or take **All Iliad**, **All scholia** or **All other texts**; the summary line states the choice.
- Choose the text searched and shown: **diplomatic** or **normalized**.
- The bar chart shows how often each word form containing the string occurs. **Sort** alphabetically or by count; set **Only words occurring at least N times** (default 1).
- Clicking a bar lists the passages with that word form (60 at a time); choosing a passage shows its manuscript page with the word marked.
- Every manuscript page in the page view has **‹ Previous page** and **Next page ›** buttons: the page before or after in the codex, even one with no indexed text. The marks stay on the passages that match.
- The **Fold up chart** button (top left of the chart header) hides the bars and their controls (sort, minimum, table, CSV) so the passages and page below get the room. While folded the button reads **Show chart** and the header says which word form is chosen and how often it occurs ("Chosen: μῆνιν (3 occurrences)", or "No bar chosen"). Folding changes nothing else: the chosen bar, passage and page stay as they are, and the chart stays folded through new searches until you show it again. It is not stored in the address.

- **Code spans in texts:** text a release marks with backticks (Markdown `` `like this` ``) is shown in `<code class="md">` elements, without the backticks (passage text, scholia, snippets, tooltips and popovers; `src/code-spans.js`). A backtick with no partner in its passage is shown as it is. Copied text and CSV keep the Markdown as it is.

## Optional URL parameters

This app keeps its state in a `#` hash, not in query-string parameters; the address follows the search, so bookmarks and Back and Forward work.

- `#q=<string>&s=all&t=<diplomatic|normalized>` plus any of:
  - `v` — comma-separated version identifiers (the URN without `urn:cts:` and the final colon, e.g. `greekLit:tlg0012.tlg001.msA`); absent means all texts;
  - `b` — the word form (bar) selected;
  - `o=count` — sort by count (default: alphabetical);
  - `m` — the least number of occurrences to show (default 1);
  - `p` — the passage chosen.

## Data sources

- `#!ctscatalog` and `#!ctsdata`: the texts searched.
- For the page view of a chosen passage: `#!citerelationset` (the DSE `urn:cite2:hmt:hmtdse.v1:all` and the commentary index `urn:cite2:hmt:commentary.v1:all`, found through `#!datamodels`), `#!datamodels`, `#!citecollections` and `#!citedata` (codex pages and their labels); `#!citelibrary` (release name in the status line).
- The release (`hmt-current.cex`) is fetched when the page opens; if that fails, a saved copy can be dropped on the page or chosen with the file picker.
- **A dropped release is carried to the apps its links open:** when you drop a release file on this app (or choose it with the file picker), its name appears in the header (*Release: name*) and the links to other apps open them with that release instead of the default one; each of them then does the same for its own links. This works for relative and GitHub Pages links alike and between local files, web servers and GitHub Pages, but only for a plain click: a middle or modifier click, or "open in a new tab" from the menu, opens the plain link and the other app loads the default release (or asks for a file). The release is passed from tab to tab with `postMessage`, nothing is stored, and the opening tab must stay open while the new tab loads (a reload of the new tab asks again, so it needs the opening tab open too). An app with no dropped release is not changed: its links open without an opener and the other app loads the default release as before. `src/release-share.js`.

## Output options

- **Download CSV** of the table of word forms and counts, named `string-counts-<query, transliterated>.csv` (UTF-8 with a byte-order mark, so spreadsheets read it correctly).
- The same table can be viewed on the page with **Show as table**.

## Links

- **Page URN:** the page URN under each page heading links to `codices.html?page=<page URN>`, in a new tab (so your place here is kept).
- **Passage links:** in the page view, each *Iliad* line number (and the number of any other text passage) and each scholion heading ("Scholion 1.13 (main) on 1.9") links to `codices.html?text=<passage URN>`, in a new tab. The passage lists (the buttons you choose a passage from) are not links.
- **Passage links in the list:** the reference at the top of each passage in the list (for example `1.1`) links to `codices.html?text=<passage URN>` (new tab). Clicking elsewhere on the row chooses the passage; Tab to a row and press Enter does the same.
- **Relative links:** the addresses above are relative (`codices.html?…`), so the other app is found in the same folder or on the same site, from a file or a web server. The switch **Relative links** in the header (on by default) turns this off: the links then go to the apps on GitHub Pages (`https://neelsmith.github.io/hmt-apps/…`). The setting is remembered in the browser where it lets the page keep it (on a web server it is shared by the apps; opened from files, some browsers keep it per file) and links already on the screen change when it is switched. `src/app-links.js`.
