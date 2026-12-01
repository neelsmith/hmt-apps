# dsecheck-viz.html — DSE check, light table

## Summary

A light table of the pages of one codex (as in `codices.html`), each thumbnail badged with the number of DSE inconsistencies found on that page, or a green check mark if there are none.

## User options and display

- Codex menu (each with its page count and total inconsistencies); **Find** a page by name; **Only pages with inconsistencies**; thumbnail **Size** slider.
- Hovering a thumbnail gives the breakdown. Choosing a page opens it in `codices.html` in a new tab.
- **What is counted on a page** — the same two findings as `dsecheck-paginated.html`: (1) scholia that no DSE record names, placed on the page as there (the page of the *Iliad* line the scholion comments on); (2) DSE records that put a scholion on the page (the record's surface) though the editions do not have that scholion. Other DSE problems (a record for an *Iliad* line the text lacks, a passage that is not a CTS URN, image problems) are not counted here; `dse-check.html` reports them. Passages missing from the DSE that are not scholia (e.g. *Iliad* lines) are not charged to pages.
- A page that no DSE record names (a cover, a blank leaf) counts 0: it has no text to be inconsistent about. Its badge is a grey **0**; the green ✓ is only for pages that have DSE records and no inconsistencies.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags.

- `codex` — a codex collection URN (e.g. `urn:cite2:hmt:msA.v1:`); opens that codex's light table. Choosing a codex in the menu updates the address.

## Data sources

Those of `dse-check.html` and `dsecheck-paginated.html` (editions, DSE records, image catalog, commentary index, codex model and its pages), plus `#!citelibrary` for the release name. The release (`hmt-current.cex`) is fetched when the page opens; if that fails, a saved copy can be dropped on the page or chosen with the file picker.
- **A dropped release is carried to the apps its links open:** when you drop a release file on this app (or choose it with the file picker), its name appears in the header (*Release: name*) and the links to other apps open them with that release instead of the default one; each of them then does the same for its own links. This works for relative and GitHub Pages links alike and between local files, web servers and GitHub Pages, but only for a plain click: a middle or modifier click, or "open in a new tab" from the menu, opens the plain link and the other app loads the default release (or asks for a file). The release is passed from tab to tab with `postMessage`, nothing is stored, and the opening tab must stay open while the new tab loads (a reload of the new tab asks again, so it needs the opening tab open too). An app with no dropped release is not changed: its links open without an opener and the other app loads the default release as before. `src/release-share.js`.

## Output options

None.

## Links

- **Thumbnails:** choosing a page opens `codices.html?page=<page URN>` in a new tab.
- **Relative links:** the addresses above are relative (`codices.html?…`), so the other app is found in the same folder or on the same site, from a file or a web server. The switch **Relative links** in the header (on by default) turns this off: the links then go to the apps on GitHub Pages (`https://neelsmith.github.io/hmt-apps/…`). The setting is remembered in the browser where it lets the page keep it (on a web server it is shared by the apps; opened from files, some browsers keep it per file) and links already on the screen change when it is switched. `src/app-links.js`.
