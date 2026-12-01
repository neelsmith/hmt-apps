# propernames.html — Proper names

## Summary

Passages where a personal, geographic or ethnic name occurs, each on its manuscript page with names marked.

## User options and display

- Choose the **kind of name** (personal, geographic or ethnic), then a name from the menu; the **Find** box narrows the menu.
- Choose the text shown: **diplomatic** or **normalized**.
- The passages where the name occurs are listed by version (60 at a time, with a "show more" button), each with its manuscript page. Choosing one shows that page's *Iliad* lines and scholia, with every name marked in a colour for its kind (person, place, ethnic group); passages and scholia containing the chosen name are unfolded.
- Names are attributed to words by learning from the release; a word that cannot be attributed is shown as a name of unknown identity.
- Every manuscript page in the page view has **‹ Previous page** and **Next page ›** buttons: the page before or after in the codex, even one with no indexed text. The marks stay on the passages that match.
- **Live names:** in the text of the page, a name the app has identified (a solid-outlined name, not one marked "which one is not determined") is a link within the app: hover to underline it, click to make it the name searched for. The menu and kind follow, and the passage you clicked in is shown with the new name marked. Names whose identity is not determined are not clickable.

- **Code spans in texts:** text a release marks with backticks (Markdown `` `like this` ``) is shown in `<code class="md">` elements, without the backticks (passage text, scholia, snippets, tooltips and popovers; `src/code-spans.js`). A backtick with no partner in its passage is shown as it is. Copied text and CSV keep the Markdown as it is.

## Optional URL parameters

This app keeps its state in a `#` hash, not in query-string parameters; the address follows the search, so bookmarks and Back and Forward work.

- `#k=<pers|place|ethnic>&i=<name id>[&p=<passage>]` — the kind of name, the name's object id (e.g. `pers1`) and the passage chosen.

## Data sources

- `#!citerelationset`: the name indexes `urn:cite2:hmt:persnameindex.v1:all`, `placenameindex.v1:all` and `ethnicgroupindex.v1:all`; also the DSE and the commentary index for the page view.
- `#!citedata` (with `#!citecollections`): the `pers` and `place` collections (label, description, redirect), and the codex pages (labels, order).
- `#!ctscatalog`, `#!ctsdata` and `#!datamodels`: the texts, and the model that finds the commentary index.
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched when the page opens; if that fails, a saved copy can be dropped on the page or chosen with the file picker.
- **A dropped release is carried to the apps its links open:** when you drop a release file on this app (or choose it with the file picker), its name appears in the header (*Release: name*) and the links to other apps open them with that release instead of the default one; each of them then does the same for its own links. This works for relative and GitHub Pages links alike and between local files, web servers and GitHub Pages, but only for a plain click: a middle or modifier click, or "open in a new tab" from the menu, opens the plain link and the other app loads the default release (or asks for a file). The release is passed from tab to tab with `postMessage`, nothing is stored, and the opening tab must stay open while the new tab loads (a reload of the new tab asks again, so it needs the opening tab open too). An app with no dropped release is not changed: its links open without an opener and the other app loads the default release as before. `src/release-share.js`.

## Output options

None.

## Links

- **Page URN:** the page URN under each page heading links to `codices.html?page=<page URN>`, in a new tab (so your place here is kept).
- **Passage links:** in the page view, each *Iliad* line number (and the number of any other text passage) and each scholion heading ("Scholion 1.13 (main) on 1.9") links to `codices.html?text=<passage URN>`, in a new tab. The passage lists (the buttons you choose a passage from) are not links.
- **Passage links in the list:** the reference at the top of each passage in the list (for example `1.1`) links to `codices.html?text=<passage URN>` (new tab). Clicking elsewhere on the row chooses the passage; Tab to a row and press Enter does the same.
- **Relative links:** the addresses above are relative (`codices.html?…`), so the other app is found in the same folder or on the same site, from a file or a web server. The switch **Relative links** in the header (on by default) turns this off: the links then go to the apps on GitHub Pages (`https://neelsmith.github.io/hmt-apps/…`). The setting is remembered in the browser where it lets the page keep it (on a web server it is shared by the apps; opened from files, some browsers keep it per file) and links already on the screen change when it is switched. `src/app-links.js`.
