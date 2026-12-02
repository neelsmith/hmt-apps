# hmt-mom.html — HMT MOM

## Summary

Builds a CEX release from a repository where editors are working, instead of loading a release of the HMT archive, parses it, and offers its codices and their pages. (*Mom*: mandatory ongoing maintenance.) Code: `src/mom.js`, `src/xml-lite.js` and `src/apps/hmt-mom/`. First stage: the release is assembled and parsed, and a codex and page can be chosen, and the page opened in other apps.

## User options and display

- **Where the repository is:** the page is expected to sit in a directory directly under the repository root, so that its parent directory is the root. Served over `http(s)`, it reads the repository from there; this needs a server that lists directories (as `python3 -m http.server` does). Opened from a file, or from a server that does not list directories, the browser does not allow that, and the page asks you to **choose the repository folder** (a folder picker; nothing is uploaded). **Build again** goes back to the start.
- **Release built from the repository:** a summary (CEX files concatenated, editions made, lines in all), and three fold-outs: the CEX files in the order they were concatenated, with their line counts; the editions made from XML, with source file and passage count; and warnings (from assembling the release and from checking it as a release).
- **Download the CEX release** saves the assembled text as `hmt-mom.cex`.
- **Codex** menu, built from the parsed release (every collection following the codex model, `urn:cite2:hmt:datamodels.v1:codexmodel`); with one codex it is chosen already. **Page** menu: the codex's pages in codex order. Choosing a page lists the codex (label and URN), the page (label, URN, sequence number) and its image URN and the number of text passages the DSE indexes to it, and the links described under Links.
- The status line gives the library name, the number of passages of text and of pages.

### How the release is assembled

The release is the following concatenated, each file followed by an empty line:

1. the CEX files of `header/` (library metadata and data models; in file-name order, numbers as numbers: `0.…` before `1.…`), `dse/`, `codices-catalog/`, `codices-data/` and `images/`, then `textconfigs/catalog.cex` (the text catalog);
2. a `#!ctsdata` block for each diplomatic and each normalized edition made from XML.

Only `.cex` files are used; files whose names begin with a dot are ignored. `#!citerelationset` blocks with the same `urn` and the same header line (the DSE of the *Iliad* and of the scholia, kept in two files, both `urn:cite2:hmt:hmtdse.v1:all`) are merged into the first, whose `label` is kept, because readers of a release take one block for a relation set; the summary says so. Blocks with the same `urn` but a different header are left apart, with a warning.

### Making the editions

`textconfigs/citation.cex` has a header line `urn|file|citation` and a line for each text: its version URN, with the book the file holds as its passage part (`urn:cts:greekLit:tlg0012.tlg001.msA:23`); the XML file, relative to the repository root; and how it is cited. Two ways are understood; a text with another is skipped with a warning. A text whose version is not in `textconfigs/catalog.cex` is made, with a warning. If the URN names a book, only that book is made.

- `TEIDivLine`, the *Iliad*: the book is the `n` of a `/TEI/text/body/div`, the line the `n` of its `l` elements: `urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:23.1`.
- `TEIThreeDivsGrouped`, scholia: the book is the `n` of a `/TEI/text/group`; the text whose `n` is the work id of the URN (`msAint` for `urn:cts:greekLit:tlg5026.msAint.hmt:`) holds the scholia, `div type="scholion"` with an `n`. Each has child `div`s `lemma`, `ref` and `comment`; the lemma and the comment are citable (`…:23.102.lemma`, `…:23.102.comment`) and the `ref` is not part of the edition. Several texts may share one file (as the five scholia of the repository do).

The exemplar URNs add `.diplomatic` or `.normalized` to the version (`urn:cts:greekLit:tlg5026.msAint.hmt.normalized:23.102.comment`). The text of a passage is the text of all its nodes, except:

- the text of `rs type="waw"` (word as word) is put in backticks (``δια τοῦ `κ`: ξεινοδόκος``);
- in a `choice`, `abbr`, `sic` and `orig` belong to the diplomatic edition only, `expan`, `corr` and `reg` to the normalized, in whichever order they come.

Runs of white space become one space and the ends are trimmed; the content of a `p` is set off by spaces. A passage with no text is left out, a repeated reference is made once (the first), and a `|` in a text becomes a space; each is a warning. A file that is not well-formed XML is a warning naming the line, and its texts are skipped.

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

- **Validate/verify this page:** when a page is chosen, a list of links appears under that heading, each opening an app in a new tab with the release built here and the URN of the page as its `page` parameter: **Character set usage** (`charusage.html?page=<page URN>`), **DSE completeness** (`codices.html?page=<page URN>`), **DSE accuracy** (`iliad-scholia-image.html?page=<page URN>`) and **Named entity tagging** (`propernames.html?page=<page URN>`).
- **Page summaries:** a second list, under that heading, with **DSE check by page** (`dsecheck-paginated.html?page=<page URN>`) and **DSE check, light table** (`dsecheck-viz.html?page=<page URN>`), opened the same way.
- **The release goes along:** the assembled release is treated as a dropped release (see `notes/links.md`): its name, *built from the repository*, shows in the header, and a plain click on a link opens the app with it, so the app does not fetch the default release. A middle-click, modifier-click or "open in a new tab" from the menu opens the plain link, without the release. The opening tab must stay open while the new tab loads.
- **Relative links:** the addresses are relative (`charusage.html?…`), so the apps are found in the same folder as `hmt-mom.html`; the header checkbox **Relative links** (on by default) makes them go to `https://neelsmith.github.io/hmt-apps/…` instead.
