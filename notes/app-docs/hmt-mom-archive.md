# hmt-mom-archive.html — HMT MOM, archive release

## Summary

Version 0.1.1. Works like `hmt-mom.html` (a codex and page menu, the page's details, and links that open the page in other apps), except that it does not build a release from a repository: it uses the current release of the HMT archive, like the other apps. Code: `src/apps/hmt-mom/app.js`, shared with `hmt-mom.html` and switched by `<body data-source="archive">`.

## User options and display

- No repository, no “Release built from the repository” section and no CEX download.
- **Codex** and **Page** menus (the page menu lists the pages of the codex chosen). Choosing a page shows its details: codex, page, page URN, sequence, number of text passages the DSE indexes to it, and image.
- For the chosen page, three lists of links to the other apps, each opening the page there:
  - **Validate**: “Character set usage” (`charusage.html`), “DSE check by page” (`dsecheck-paginated.html`), “Commentary check: scholia not indexed” and “Commentary check: indexed to another page” (both `commentary-check.html`), each with the number of problems found on the page;
  - **Verify**: “DSE completeness” (`manuscripts.html`), “DSE accuracy” (`text-image.html`) and “Named entity tagging” (`propernames.html`);
  - **Page summaries**: `hmt-mom-viz.html` (light table of the codex), `charusage.html` for the whole codex, `commentary-check.html` for the pages of the codex, and `dsecheck-books.html` (which covers the whole release). Each is followed by its total in parentheses for the chosen codex: invalid characters; findings of the commentary check on its pages (scholia the index to Iliad lines does not name, entries not in the editions, passages on another page, entries that cannot be resolved); errors the DSE check by book lists for its pages (scholia without a DSE record, DSE records for lines the text lacks).
- The status line gives the library name and the number of passages of text and of pages.
- No **Quantity marks** switch: the app shows no passage text.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags.

- `page` — a page URN, or a codex URN: selects that page (or codex). `hmt-mom-viz.html` links here with it.

## Data sources

- The same blocks as the other apps, read from the release: `#!citerelationset` (DSE and commentary index), `#!ctscatalog`, `#!ctsdata`, `#!datamodels`, `#!citecollections`, `#!citedata` and `#!citelibrary`.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.
- A dropped or chosen release is named in the header (*Release: name*) and carried to the apps this one's links open (plain clicks only).

## Output options

None.

## Links

- The Validate, Verify and Page summaries links, as in `hmt-mom.html`; they carry a dropped release along.
- `hmt-mom-viz.html` links here (`page=<page URN>`).
- Links are relative (`manuscripts.html?…`) by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The choice is remembered where the browser allows. The home and Docs links in the header are always absolute.
