# propernames.html (2026-12-02)

New app counting the string forms of each proper name, grouped by name id, ignoring accents, breathings and other diacritics (and case, and σ/ς).

- Index rows now carry an `@form` extension on the passage URN (`…:1.5@Διὸς`), with `[n]` for the n-th occurrence of a repeated string. Rows without it (older releases) are listed as "form not indicated". The `@` part is not a token position: it is the literal string, located by n-th literal match for tooltips.
- `readNames` (src/propernames.js) now also returns `occurrences`, every usable index row with its raw passage; nothing else about it changed (passage keys still drop the `@` part).
- New `src/scope.js`: `pageScope`, `dseKeysOnPages`, `passagesOnScope` moved out of `src/charusage.js` (charusage inlines scope.js first; test import updated), plus `textScope` for the `text` parameter (group, work, version, book, passage or range).
- New `src/nameforms.js`, `src/apps/propernames/`, `test/nameforms.test.js`; `propernames.html  0.1.0` in version.txt (text searching). Params: `kind`, `sort`, `name`, `form`, `page`, `text`.
- Checked in Chromium on file:// with a synthetic release (the current archive copy in scratch/ has no `@` forms; `scratch/hmt-forms.cex` adds a first-capital-word form to every name row). 233 tests pass.
- Quarto not touched (left to the user): needs `quarto/docs/propernames/index.qmd`, a `_quarto.yml` entry and a line in `quarto/apps/index.qmd`.
- hmt-mom.html (2026-12-02): builds a release from a repository (header, dse, codices-*, images, textconfigs + TEI XML → diplomatic/normalized ctsdata); codex and page menus. src/xml-lite.js, src/mom.js, test/mom.test.js (VA23_REV=/path npm test also checks the real repository). Quarto page left to the user.
- hmt-mom: on choosing a page, links to charusage, codices, iliad-scholia-image and propernames (page=<page URN>), carrying the built release through release-share.js (setSharedRelease); checked end to end in Chromium over http.
- hmt-mom merges #!citerelationset blocks with the same urn+header (DSE kept in two files). va23-rev: DSE relation sets renamed urn:cite2:hmt:hmtdse.v1:all; hmt datamodels collection declared in header/0 and its models in their own citedata block.
