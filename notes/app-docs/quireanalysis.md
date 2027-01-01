# quireanalysis.html — Quire analysis

Unifies `quires.html` (facing pages) and `quires-diagram.html` (diagrams). Same manuscript menu, list of quires (label, number of sheets, *Iliad* range linked to `physical-text.html`), warnings, data sources and release loading as those apps.

## Display
A **Display** menu: **Diagram** (default) or **Facing pages**. Clicking a quire unfolds it as in the corresponding app: the diagram of its folios with bifolio brackets, recto/verso links to `manuscripts.html` and *Iliad* ranges; or the table of sheets with thumbnails of the exterior and interior verso/recto, page name and *Iliad* range under each. The **Size** slider (thumbnail width) appears only with Facing pages. Changing the display redraws the quires that are open, and they stay open.

## URL parameters (query string)
`ms`, `quire`, `page` as in the two apps (`page` outranks `ms` and `quire`, opens the quire with the page and highlights it: a shaded page cell, or a band behind the folio); plus `view=pages` for Facing pages (no `view` is the diagram). The address follows the menu choices and the quire opened last.

## Differences from the two apps
The links between the apps (quire label to the other display; quire number of the diagram to `quires.html`) are gone, since the display is a menu. Several quires can be open at once in either display.

Code: `src/apps/quireanalysis/` (no new shared module; uses `src/quires.js`).
