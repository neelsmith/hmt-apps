# hmt-mom-viz.html — MOM light table

## Summary

A light table of the pages of one codex (as in `dsecheck-viz.html`), each thumbnail badged with the total number of problems the MOM checks find on that page, or a green check mark if there are none. Choosing a page opens it in `hmt-mom-archive.html` with the same release.

## User options and display

- Codex menu (each with its page count and total problems); **Find** a page by name; **Only pages with problems**; thumbnail **Size** slider.
- Hovering a thumbnail gives the breakdown.
- **What is counted on a page** — the sum of:
  1. DSE inconsistencies, as in `dsecheck-viz.html`: scholia that no DSE record names (placed on the page of the *Iliad* line they comment on), and DSE records that put a scholion on the page though the editions lack it.
  2. Problems of the commentary index, as in `commentary-check.html`, charged to the page(s) of the scholion's own DSE records: scholia the index does not name, and scholia indexed to an *Iliad* passage that is not on any page of the scholion. Index entries that cannot be placed on a page (a scholion with no DSE record, an *Iliad* passage missing from the texts) are not counted.
  3. Invalid characters: occurrences of characters outside the valid set (`validchars.md`) in the diplomatic and normalized texts of the passages the DSE puts on the page. A character invalid in both editions counts once in each.
- A page that no DSE record names counts 0; its badge is a grey **0**. The green ✓ is for pages with DSE records and no problems.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags.

- `codex` — a codex collection URN (e.g. `urn:cite2:hmt:msA.v1:`); opens that codex's light table.
- `page` — a page URN (or a codex URN): opens its codex with the page marked.

## Data sources

The release (`hmt-current.cex`), fetched when the page opens; if that fails, a saved copy can be dropped on the page or chosen with the file picker. Used: the editions (`#!ctscatalog`, `#!ctsdata`), the DSE records, the image catalog, the commentary index, the codex model with its pages, and `#!citelibrary` for the release name.

- **Dropped release:** a release dropped on the app is carried to the apps its links open, so they use it too. See `notes/links.md`.

## Output options

None.

## Links

- **Thumbnails:** choosing a page opens `hmt-mom-archive.html?page=<page URN>` in a new tab, with the same release.
- **Relative links:** addresses are relative, so `hmt-mom-archive.html` is found in the same folder; the header checkbox **Relative links** makes them go to `https://neelsmith.github.io/hmt-apps/…` instead.
