# hmt-mom.html — HMT MOM

## Summary

Builds a CEX release from a repository where editors are working, instead of loading a release of the HMT archive, parses it, and offers its codices and their pages. (*Mom*: mandatory ongoing maintenance.) Code: `src/mom.js`, `src/xml-lite.js` and `src/apps/hmt-mom/`. First stage: the release is assembled and parsed, and a codex and page can be chosen, and the page opened in other apps.

## User options and display

- **Where the repository is:** the page is expected to sit in a directory directly under the repository root, so that its parent directory is the root. Served over `http(s)`, it reads the repository from there; this needs a server that lists directories (as `python3 -m http.server` does). Opened from a file, or from a server that does not list directories, the browser does not allow that, and the page asks you to **choose the repository folder** (a folder picker; nothing is uploaded). **Build again** goes back to the start.
- **Release built from the repository:** a summary (CEX files concatenated, editions made, lines in all), and three fold-outs: the CEX files in the order they were concatenated, with their line counts; the editions made from XML, with source file and passage count; and warnings (from assembling the release and from checking it as a release). A warning about passages (passages with no text left out, passages with a `|` in the text, scholia with no `ref` or no CTS URN in it) unfolds, by clicking it, to a list of those passages or scholia, as CTS URNs. So does the release warning that a block's rows do not have the right number of values (such as the rows of a `#!citerelationset` with a stray `|`): it lists the rows as `row N: <the line>`, where N counts the rows after the block's header.
- **Download the CEX release** saves the assembled text as `hmt-mom.cex`.
- **Codex** menu, built from the parsed release (every collection following the codex model, `urn:cite2:hmt:datamodels.v1:codexmodel`); with one codex it is chosen already. **Page** menu: the codex's pages in codex order. Choosing a page lists the codex (label and URN), the page (label, URN, sequence number) and its image URN and the number of text passages the DSE indexes to it, and the links described under Links.
- The status line gives the library name, the number of passages of text and of pages.

### How the release is assembled

The release is the following concatenated, each file followed by an empty line:

1. the CEX files of `header/` (library metadata and data models; in file-name order, numbers as numbers: `0.…` before `1.…`), `dse/`, `codices-catalog/`, `codices-data/` and `images/`, then `textconfigs/catalog.cex` (the text catalog);
2. a `#!ctsdata` block for each diplomatic and each normalized edition made from XML.
3. the index of scholia to *Iliad* passages, made from the `ref` of each scholion (see below).
4. the indexes of personal names, place names and ethnic groups, made from the XML (see *Name indexes* below).

In `dse/`, a file `dse-header.cex` declares the one DSE relation set (`#!citerelationset`, `urn|…`, `label|…` and the column header line); it is concatenated first, and every other `.cex` file there that does not begin with a `#!` or `//` line is taken as pure data, its rows following the header directly (no empty line between). Files in `dse/` that declare their own `#!citerelationset` still work, and blocks with the same URN and header are merged, as below.

Only `.cex` files are used; files whose names begin with a dot are ignored. `#!citerelationset` blocks with the same `urn` and the same header line (the DSE of the *Iliad* and of the scholia, kept in two files, both `urn:cite2:hmt:hmtdse.v1:all`) are merged into the first, whose `label` is kept, because readers of a release take one block for a relation set; the summary says so. Blocks with the same `urn` but a different header are left apart, with a warning.

### Making the editions

`textconfigs/citation.cex` has a header line `urn|file|citation` and a line for each text: its version URN, with the book the file holds as its passage part (`urn:cts:greekLit:tlg0012.tlg001.msA:23`); the XML file, relative to the repository root; and how it is cited. Two ways are understood; a text with another is skipped with a warning. A text whose version is not in `textconfigs/catalog.cex` is made, with a warning. If the URN names a book, only that book is made.

- `TEIDivLine`, the *Iliad*: the book is the `n` of a `/TEI/text/body/div`, the line the `n` of its `l` elements: `urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:23.1`. A `head` with an `n` (`<head n="title">`) is cited too (`1.title`).
- `TEIDivDivLine`, a text with three tiers (the *Anthology*): the `n` of each `/TEI/text/body/div`, of each `div` in it and of each `l` in that, cited `book.poem.line` (`urn:cts:greekLit:tlg7000.tlg001.msA.diplomatic:9.387.1`). A `head` with an `n` (`<head n="title">`) is cited like a line (`9.387.title`). The passage part of the URN may name one outer `div`.
- `TEIDivAb`, a text with two tiers of citation (the *Chrestomathy* of Proclus): the `n` of each `/TEI/text/body/div` and of each `ab` in it, cited `div.ab` (`Homer.1`, `Homer.title`). The passage part of the URN in `citation.cex` may name one `div`; empty, every `div` is used.
- `simpleAb`, a text with one tier of citation (*On Signs* by Aristonicus): the `n` of each `/TEI/text/body/ab`. The passage part of the URN may name one `ab`; empty, all are used.
- `TEIThreeDivsGrouped`, scholia: the book is the `n` of a `/TEI/text/group`; the text whose `n` is the work id of the URN (`msAint` for `urn:cts:greekLit:tlg5026.msAint.hmt:`) holds the scholia, `div type="scholion"` with an `n`. Each has child `div`s `lemma`, `ref` and `comment`; the lemma and the comment are citable (`…:23.102.lemma`, `…:23.102.comment`) and the `ref` is not part of the edition. Several texts may share one file (as the five scholia of the repository do).

The exemplar URNs add `.diplomatic` or `.normalized` to the version (`urn:cts:greekLit:tlg5026.msAint.hmt.normalized:23.102.comment`). The text of a passage is the text of all its nodes, except:

- the text of `rs type="waw"` (word as word) is put in backticks (``δια τοῦ `κ`: ξεινοδόκος``);
- the content of every `ref` element (a citation such as `<ref type="urn">`) is left out, so the editions do not carry the cited URN or the text of a linked title;
- the characters `_` and `^` (vowel quantity) and `+` (floating diaeresis) are kept in the diplomatic edition and dropped from the normalized one (see `notes/quantity-marks.md`), and so is the omission bracket U+2E0C (always kept in the diplomatic edition; the **Quantity marks** switch does not touch it);
- in a `choice`, `abbr`, `sic` and `orig` belong to the diplomatic edition only, `expan`, `corr` and `reg` to the normalized, in whichever order they come.

Runs of white space become one space and the ends are trimmed; the content of a `p` is set off by spaces. A passage with no text is left out (with a warning, except for the empty `lemma` of a scholion, which is left out silently; an empty `comment` or `ref` is warned about), a repeated reference is made once (the first), and a `|` in a text becomes a space; each is a warning. A file that is not well-formed XML is a warning naming the line, and its texts are skipped.

A back tick (U+0060) in the text of the XML source is not valid there. It cannot be flagged later, because in a release the back tick is also the mark of `rs type="waw"` content (and `charusage.html` accepts it for that reason), so the build reports each text with a back tick in a source passage as a warning, naming the passages.

### Indexing scholia to *Iliad* passages

For each text of `TEIThreeDivsGrouped` (scholia) a record is made for every scholion, in the relation set `urn:cite2:hmt:commentary.v1:all` (header `scholion|iliad`, the commentary model of the HMT release):

- the **scholion** is named by the version URN and its book and `n`, the whole scholion and not its lemma or comment: `urn:cts:greekLit:tlg5026.msAint.hmt:23.102`;
- the **Iliad passage** is the CTS URN in the scholion's `ref` div, as it is written (`urn:cts:greekLit:tlg0012.tlg001.msA:23.2`, a range, or one with an `UNKNOWN` passage). If the `ref` holds several URNs, the scholion gets a record for each; a repeated pair is made once. A scholion with no `ref`, or with no CTS URN in it, is not indexed, with a warning (counted per text).

The block is added after the editions, with a `#!datamodels` line that says the relation set follows the commentary model (`urn:cite2:cite:datamodels.v1:commentarymodel`) unless the repository's CEX files already say so. If those files already have the relation set `urn:cite2:hmt:commentary.v1:all`, the one made from the XML is **not** added, with a warning. The summary gives the number of scholia and records.

## Optional URL parameters

None.

## Data sources

- The repository: `header/`, `dse/`, `codices-catalog/`, `codices-data/`, `images/` (CEX), `textconfigs/catalog.cex`, `textconfigs/citation.cex`, and the XML files that `citation.cex` names. The page reads them from the directory above it over `http(s)`, or from a folder chosen with the folder picker; it does not load the release from the archive, and does not take a dropped release.
- The apps the links open must be in the same folder as `hmt-mom.html` (the repository's `validation/` directory, say). Whether they show anything for this release depends on the data; see the note on the DSE below.
- The assembled release is parsed like any release; the codices and their pages are read from the codex-model collections of `#!datamodels`, `#!citecollections` and `#!citedata` (`sequence`, `urn`, `label`, `image`).
- Note: the DSE of the repository uses relation sets `urn:cite2:hmt:dse.v1:…` with the columns `psg|img|surface`, not `urn:cite2:hmt:hmtdse.v1:all` with `passage|imageroi|surface` as the archive's release; the other apps do not read it.

## Output options

- **Download the CEX release** (`hmt-mom.cex`): the whole assembled release.

## Links

- **Links for the chosen page**, in three lists, each opening an app in a new tab with the release in use and the URN of the page as its `page` parameter (plain clicks carry the release along; see `notes/links.md`):
  - **Validate**, each with the number of problems on the page in parentheses: **Character set usage** (`charusage.html`; invalid characters in the page's texts), **DSE check by page** (`dsecheck-paginated.html`; DSE inconsistencies) **Commentary check: scholia not indexed** (`commentary-check.html`; scholia on the page that the commentary index does not name) and **Commentary check: indexed to another page** (the same app; scholia indexed to an *Iliad* passage on a different page). The two kinds of error are counted and linked separately.
  - **Verify**: **DSE completeness** (`codices.html`), **DSE accuracy** (`iliad-scholia-image.html`) and **Named entity tagging** (`propernames.html`).
  - **Page summaries**, shown as soon as a codex is chosen (before any page): **MOM light table** (`hmt-mom-viz.html?codex=<codex URN>`), with the codex's total of the three Validate counts in parentheses. Once a page is chosen, the link passes `page=<page URN>` (the table marks that page) and the count is that page's.

  Also there, for the whole codex whatever page is chosen: **Character set usage** (`charusage.html?page=<codex URN>`, such as `urn:cite2:hmt:msA.v1:`), with the codex's invalid-character count in parentheses.
  And **DSE check by book** (`dsecheck-books.html`), which takes no `page`: it opens with the release only.

The counts are those of `hmt-mom-viz.html` (see `notes/app-docs/hmt-mom-viz.md`), found when the first page is chosen. The address's `page` parameter (a page or codex URN) chooses the page when the app opens.
- **The release goes along:** the assembled release is treated as a dropped release (see `notes/links.md`): its name, *built from the repository*, shows in the header, and a plain click on a link opens the app with it, so the app does not fetch the default release. A middle-click, modifier-click or "open in a new tab" from the menu opens the plain link, without the release. The opening tab must stay open while the new tab loads.
- **Relative links:** the addresses are relative (`charusage.html?…`), so the apps are found in the same folder as `hmt-mom.html`; the header checkbox **Relative links** (on by default) makes them go to `https://neelsmith.github.io/hmt-apps/…` instead.

## Name indexes

For every text, the `persName`, `placeName` and `rs type="ethnic"` elements that have an `n` give a row `passage|name id` in the index `urn:cite2:hmt:persnameindex.v1:all` (`passage|person`), `urn:cite2:hmt:placenameindex.v1:all` (`passage|place`) or `urn:cite2:hmt:ethnicgroupindex.v1:all` (`passage|ethnic`), in the order of the text. The name id is the `n` as it is written (a warning counts those that are not CITE2 URNs). The passage is the URN of the version (for a scholion, without `.lemma` or `.comment`, which are read as one text, the lemma first), extended with `@` and the string of the *diplomatic* text that is the name: `urn:cts:greekLit:tlg0012.tlg001.msA:1.5@Διὸς`. If the same string occurs more than once in the passage, the number of the occurrence that is this name follows: `…:1.5@Διὸς[2]`. An index the repository's CEX files already have is not added. The code is `nameIndexRows` in `src/mom.js`, which `archive.html` also uses.

The warning about names with an `n` that is not a CITE2 URN unfolds to list those names, each as the row of the name index (passage and name, then the `n` as written).
