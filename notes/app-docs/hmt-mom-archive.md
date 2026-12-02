# hmt-mom-archive.html — HMT MOM, archive release

## Summary

Works like `hmt-mom.html` (a codex and page menu, the page's details, and links that open the page in the other apps), except that it does not build a release from a repository: it loads the current release of the HMT archive, like the other apps. Code: `src/apps/hmt-mom/app.js`, shared with `hmt-mom.html` and switched by `<body data-source="archive">`, and `src/apps/hmt-mom-archive/index.html`.

## User options and display

- The release (`hmt-current.cex`) is fetched when the page opens; the release held by the app that opened this page is used instead, if there is one. If the fetch fails, a saved copy can be dropped anywhere on the page or chosen with the file picker. A dropped release is named in the header and carried to the apps the links open (see `charusage.md`).
- **Codex** and **Page** menus, the page details (codex, page, URN, sequence, number of text passages the DSE indexes to it, image) and the two lists of links are as in `hmt-mom.html`. There is no repository, no "Release built from the repository" section and no CEX download.
- The status line gives the library name and the number of passages of text and of pages.

## Optional URL parameters

None.
