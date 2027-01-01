# textcatalog.html — Text catalog check

## Summary

Version 0.1.0. Compares the text catalog of a release (`#!ctscatalog`) with the texts that have passages in its `#!ctsdata` blocks, and reports three kinds of discrepancy. Spec: `notes/specs/textcatalog.md`. Findings are reports only.

## User options and display

- A line says how many discrepancies were found; the status line gives the release, the number of catalog entries, and the number of texts and passages in `#!ctsdata`. Three folding sections, each headed by its check and a count, open when they have findings:
  1. **Cataloged texts that are not in the editions**: catalog entries with no passage in `#!ctsdata`. Entries marked `online` false are listed apart (no text is expected for them) and are not counted as discrepancies. A table gives the URN, a description (group, work, version, exemplar labels), the citation scheme and the `online` value.
  2. **Texts in the editions that are not cataloged**: work components (versions or exemplars) with passages and no catalog entry, with the number of passages and the depths of their references.
  3. **Citation depth that differs from the catalog**: for each catalog entry whose text has passages cited to another depth than its citation scheme, a table for each such text with every depth found, the number of passages at it and up to five example references.
- A text is *cataloged* if the catalog has its version (`urn:cts:greekLit:tlg0012.tlg001.msA:` for the exemplars `…msA.diplomatic:` and `…msA.normalized:`) or its exemplar itself. A catalog entry *appears in the editions* if some text with passages is that version or an exemplar of it.
- **Depth**: of a catalog entry, the number of levels of its citation scheme (`book,line` is 2, `book,scholion,part` 3, `book, poem, line` 3); of a passage, the number of parts of its reference separated by periods (`1.10.lemma` is 3). A catalog entry with an empty scheme cannot be compared, and a note says so.

## Optional URL parameters

None.

## Data sources

`#!ctscatalog` and `#!ctsdata` of the release, and `#!citelibrary` for the release name. The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens, or taken from the app that opened this one if that holds a dropped release; a saved copy can be dropped on the page or chosen with the file picker.

On `scratch/hmt-2026o.cex`: 16 catalog entries, 24 texts, 69,542 passages; no discrepancy. The four catalog entries marked not online (`e4`, `u4`, `gen4`, `laur32_3`) have no text, as expected.

## Output options

None; nothing is saved to a file.

## Links

None. The home and Docs links in the header are absolute.

## Online texts section (added)

A section "0. Online texts with passages in the editions" (folded by default) lists every valid catalog entry (it has a URN; `online` is not `false`) whose version, or an exemplar of it, has at least one passage in the release. One row per text in the editions: catalog URN, description, citation scheme, the text's URN, its passage count, and its first five references. Entries with a passage in the catalog URN are read as their version (as elsewhere). Computed by `checkTextCatalog(...).online`; it is not counted as a discrepancy.

Update: the online section has one row per catalog entry (the texts of the entry, with their passage counts, in one cell). Several catalog lines for one version (for example two poems or selections of one source file) are merged by `ctsCatalog()` into the first line's entry; the others' work titles (else version labels) appear in `entry.selections` and are shown as "Selections: …" in the description. There is no longer a "second line ignored" warning.
