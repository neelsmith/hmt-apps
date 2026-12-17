# collectiondocumenter.html (2026-12-17)

New app `src/apps/collectiondocumenter/` with its logic in `src/cite-docs.js` (`parseCitedata`, `guessCollection`, `guessType`, `propertyUrn`, `documentationCex`, URN checks) and tests in `test/cite-docs.test.js`. Docs: `notes/app-docs/collectiondocumenter.md`.

Decisions not in the request:
- Property type is preset from the values (number / boolean / string), not left blank.
- Labelling and ordering properties are menus of the documented properties (the CLAUDE.md consistency check: they must be documented), not free text.
- The property URN, collection URN and model collection cells are read-only; they follow the collection URN box.
- A blank line separates the blocks; none at the start of the file. `#!citedata`, if included, comes after `#!citeproperties`.
- The file name is the collection part of the URN plus `.cex`.
- Needs `collectiondocumenter.html` in `version.txt` (the user's file already has it).

Checked in headless Chrome (`file://`) with the Burney 86 example: the guess, the property URNs, following a changed collection URN, the download with and without `#!citedata`, and the disabled download for an invalid URN.
