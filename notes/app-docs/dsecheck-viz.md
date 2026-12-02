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

Those of `dse-check.html` and `dsecheck-paginated.html`: the editions (`#!ctscatalog`, `#!ctsdata`), the DSE records, the image catalog, the commentary index, and the codex model with its pages; plus `#!citelibrary` for the release name.
- The release (`hmt-current.cex`) is fetched when the page opens; if that fails, a saved copy can be dropped on the page or chosen with the file picker.
- **Dropped release:** a release file dropped on the app (or chosen with its file picker) is carried to the apps its links open, so they use it instead of the default release; its name shows in the header as *Release: name*. Plain clicks only; see `notes/links.md`.

## Output options

None.

## Links

- **`page`:** a page URN (or a codex URN) opens the codex containing that page, with that page's thumbnail outlined and scrolled into view. `codex` still works; choosing another codex in the menu clears `page`.
- **Thumbnails:** choosing a page opens `codices.html?page=<page URN>` in a new tab.
- **Relative links:** the addresses above are relative (`codices.html?…`), so the target is found in the same folder or on the same site. The header checkbox **Relative links** (on by default) makes them go to `https://neelsmith.github.io/hmt-apps/…` instead. See `notes/links.md`.
