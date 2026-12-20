# hmt-mom.html — HMT MOM

## Summary

Version 0.4.1. A maintenance page for the editors of the HMT. It builds a CEX release from the HMT repository checked out above the page (or from a folder you choose), then offers a codex and page menu and links that open the chosen page in the validation and verification apps with that release. Code: `src/apps/hmt-mom/app.js`, shared with `hmt-mom-archive.html`.

## User options and display

- **Finding the repository:** when the page is served over `http` or `https`, it builds a release from the repository above it (`../`). Opened from a local file, or if that fails, it asks you to choose the repository folder (the one with `header`, `dse`, `textconfigs` and the other directories) with a folder picker.
- **Release built from the repository:** a summary, a folding table of the files read (with line counts), a folding table of the editions built (edition, where from, passages), a folding list of warnings, **Download the CEX release** and **Build again**.
- **Codex** and **Page** menus (the page menu lists the pages of the codex chosen). Choosing a page shows its details: codex, page, page URN, sequence, number of text passages the DSE indexes to it, and image.
- For the chosen page, three lists of links to the other apps, each opening the page there:
  - **Validate**: “Character set usage” (`charusage.html`), “DSE check by page” (`dsecheck-paginated.html`), “Commentary check: scholia not indexed” and “Commentary check: indexed to another page” (both `commentary-check.html`), each with the number of problems found on the page;
  - **Verify**: “DSE completeness” (`manuscripts.html`), “DSE accuracy” (`text-image.html`) and “Named entity tagging” (`propernames.html`);
  - **Page summaries**: `hmt-mom-viz.html` (light table of the codex), `charusage.html` for the whole codex, `commentary-check.html` for the pages of the codex, and `dsecheck-books.html` (which covers the whole release). Each is followed by its total in parentheses for the chosen codex: invalid characters; findings of the commentary check on its pages (scholia the index to Iliad lines does not name, entries not in the editions, passages on another page, entries that cannot be resolved); errors the DSE check by book lists for its pages (scholia without a DSE record, DSE records for lines the text lacks).
- The status line gives the library name and the number of passages of text and of pages.
- No **Quantity marks** switch: the app shows no passage text.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags.

- `page` — a page URN, or a codex URN: selects that page (or codex) in the menus once the release is built.

## Data sources

- The repository directories (`header`, `dse`, `textconfigs`, and the others the build reads), read from the web server above the page or from the folder chosen. The result is a release in the same form as `hmt-current.cex`, used for all the menus, counts and checks on this page.
- The checks counted in the Validate list use the DSE, the commentary index, the editions and the valid-character set, as in `dse-check`, `commentary-check` and `charusage`.
- The built release is shared with the apps whose links are clicked from this page (as a release “built from the repository”), so they use it instead of the archive release.

## Output options

- **Download the CEX release** saves the built release as `hmt-mom.cex`.

## Links

- Validate, Verify and Page summaries links as listed above, in the apps `charusage.html`, `dsecheck-paginated.html`, `commentary-check.html`, `manuscripts.html`, `text-image.html`, `propernames.html`, `hmt-mom-viz.html`, `commentary-check.html` and `dsecheck-books.html`; each carries the page (`page=<page URN>`, or the codex URN for the whole codex) and the built release.
- `hmt-mom-viz.html` opens `hmt-mom-archive.html`, not this page.
- Links are relative (`manuscripts.html?…`) by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The choice is remembered where the browser allows. The home and Docs links in the header are always absolute.
