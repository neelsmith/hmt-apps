# `archive.html` build compared with the current release

Compared: `scratch/hmt-2026betterB.cex` (built by `archive.html` 0.1.1, after the `msB` rows of `citation.cex` were corrected and
`TEIDivDivLine` was supported) with `scratch/hmt-current.cex` (release 2026f, built by the `HmtArchive` Julia module 0.16.1),
from what should be the same source.  The `archive` directory of the repository was available for checking causes
(`authlists` was not).  Nothing was changed in `archive.html` for this note.

Items marked **fix** are defects of `archive.html`; **data** are errors in the source that the Julia build tolerates;
**decide** needs a ruling on which behaviour is wanted.

## Summary

| | `archive.html` | current (2026f) |
|---|---|---|
| lines | 183,087 | 194,124 |
| `#!ctsdata` passages | 69,542 | 80,972 |
| passages in both | 69,542 | 69,542 |
| of these, identical | 56,791 | 56,791 |

* **Identical, row for row and in the same order:** the catalog, every codex and image collection (`citecollections`,
  `citeproperties`, `citedata`, `datamodels`), the authority-list data, the Iliad page index, paragraphing, page ROIs, Comparetti
  and HMT image relation sets, and the library header (except the release id and the comment lines).
* **Texts:** every passage of the new build is in the current release; 11,430 passages of the current release are not in the new
  build, nearly all of them by design (section 1.1).  Of the 69,542 shared passages 12,751 differ, in white space (section 1.2)
  and in 407 cases in letters.
* **Different:** the DSE (a missing data model, 8 missing rows), the keys and forms of the name indexes, and 2 commentary rows.
* **Better in the new build (intended):** normalized editions have no `_ ^ +` (the current release keeps them in 106 normalized
  passages).

## 1. Texts (`#!ctsdata`)

Counts are of diplomatic and normalized passages together.

### 1.1 Passages only in the current release (11,430)

| What | Passages | Cause |
|---|---|---|
| `lemma` passages that are empty | 11,404 | by design: an empty `lemma` is left out (the current release keeps `…:1.100.lemma|` with no text) |
| `comment` passages that are empty | 20 | by design: an empty comment warns and is left out |
| scholion `msA 13.3bis` (comment) | 2 | **data**: `<div n="3bis">` has no `type="scholion"`; `archive.html` only reads `div type="scholion"` |
| scholion `e3 10.131r_3` (lemma and comment) | 4 | **data**: `<div n="131r_3" type="scolion">` (typo); same reason |

The Anthology (62 passages) and the Venetus B Iliad and scholia (1,420 and 1,296) are now present, as are the book titles.  Titles
(`<head n="title">`) are cited like lines, which fixed the missing `1.title` passages of the Iliad.

**fix** (probably): read every `div` of a scholia group that has an `n` and the `lemma`/`ref`/`comment` parts, as Julia does,
whatever its `type`.  Or fix the two `type` attributes in the source.  The 13.3bis commentary row
(`…msAint.hmt:13.3bis → …msA:13.XXX`) and the name-index rows of the three scholia are missing for the same reason.

### 1.2 Shared passages that differ (12,751)

| Category | Passages | Verdict |
|---|---|---|
| White space only: a space before punctuation, or an en-space, in the current release | 11,111 | **decide** (1.2.1, 1.2.2) |
| White space only: the new build joins words that the current release separates | 1,151 | **decide / fix** (1.2.1) |
| Letters: the new build has extra letters | 407 (388 new has extra, 17 both, 2 current has extra) | **decide, cause not determined** (1.2.3) |
| Only `_ ^ +` and U+2E0C: normalized, intended | 82 | OK |

#### 1.2.1 Spaces at element boundaries
The current release inserts a space wherever an inline element (`persName`, `placeName`, `rs`, `choice`, …) ends next to text; the
new build does not.  Checked against the XML of Iliad 23:

* `… βαθεῖα <choice><orig>δὲ</orig><reg>τὲ</reg></choice>κάππεσε τέφρη:` → current `δὲ κάππεσε`, new `δὲκάππεσε`
* `<persName>Ἠὼς</persName>Ἠὼς` → current `Ἠὼς Ἠὼς`, new `ἨὼςἨὼς`
* `<persName>Ζῆν</persName>̓.` → current `Ζῆν ̓.` (a space before a combining mark), new `Ζῆν̓.`
* `<persName>Ἀχιλλεύς</persName>:` → current `Ἀχιλλεύς :` (about 9,300 passages have a space before punctuation), new `Ἀχιλλεύς:`

The new build is faithful to the XML and glues words where the markup has no white space (1,138 passages, mostly scholia: `θεοὶἔδει`,
`τῶνἙλλήνων`).  The current build separates words but detaches punctuation and combining marks.  A rule that inserts a space at an
element boundary only between two letters would give the best of both.  Downstream, string search sees `Ἀχιλλεύς:` and
`Ἀχιλλεύς :` as different.  **decide**.

#### 1.2.2 En-space
The XML contains U+2002 (`καὶ  λείφατος` at 23.170: a space and a U+2002).  The current release keeps it (`καὶ  λείφατος`;
316 passages); `archive.html`, like `hmt-mom`, collapses all white space, U+2002 included, to one space.  **fix** if the en-space
is meaningful: collapse only ASCII white space.

#### 1.2.3 Extra letters
In 388 passages the new build has 1–3 letters more than the current release: 24.37 `τοι κέ` (current `οι κέ`), 17.44 `Ἀχιλλεῖο`
(`Ἀχιλλεῖ`), 10.572 `ἀπονίζοντο` (`ἀπνίζοντο`), 4.368 `ἀνυπόνυμίακριτός` (`ἀνυπόκριτός`), 24.518 `δεὶλ'ε` (`δεὶλ'`); both
diplomatic and normalized.  The Julia build seems to leave out the content of some element (`del`, `surplus`, `unclear`, …) that
`teiText` includes, but book 23, the only book I could compare against a source, has none of these passages.  The XML of Iliad
24.37 is in `archive/tei-editions/iliad` and would show it; I have not looked yet.

### 1.3 Marks
`_ ^ +` are kept in the diplomatic edition by both builds (84 passages each).  The normalized edition has none in the new build and
106 passages with them in the current one.  U+2E0C is in 22 diplomatic passages of both.

## 2. Relation sets

### 2.1 DSE (`hmtdse.v1:all`)
* **`#!datamodels` for the DSE is missing in the new build** (the current release has
  `urn:cite2:hmt:hmtdse.v1:all|urn:cite2:cite:datamodels.v1:dsemodel|Passage of text in a digital scholarly edition|…`).  Apps that
  look for the DSE by model will not find it.  **fix**: declare it in `dse-catalog/dse-header.cex` or `datamodels/datamodels.cex`,
  or have `archive.html` add it.
* The label differs: new `Collection of DSE records for Venetus A, Iliad 1` (the label of one DSE file, in `dse-header.cex`),
  current `Homer Multitext project indexing of digital scholarly editions`.  **data**.
* 8 rows are missing in the new build (`msA 1.720–1.724, 1.729, 1.730`, and `msAil 1.1052`; 26,881 lines against 26,889 with the
  label).  **Cause found**: in `dse-data/dse-va-scholia01.cex` these lines end with a `|` (four columns, the last empty):
  `urn:cts:…msA.hmt:1.720|urn:cite2:hmt:vaimg.2017a:VA017RN_0018@…|urn:cite2:hmt:msA.v1:17r|`.  `archive.html` leaves out lines that
  do not have three values; Julia takes the first three.  **fix**: accept a trailing empty column (and warn); or **data**: remove
  the `|`.  All other rows are identical and in the same order.

### 2.2 Commentary (`commentary.v1:all`): 11,205 rows against 11,207
* The 2 rows missing are the vanished scholia of 1.1 (13.3bis, e3 10.131r_3).
* 28 rows differ only in the `@` text.  The current release keeps the whole subreference (`…e3:8.235-236@Ζεῦ πάτερ`); the new build
  stops at the first space (`@Ζεῦ`).  **fix**: the URN pattern of `scholiaCommentary` stops at white space; it should take the rest
  of the `ref` after the `@`.
* 14 URNs end in a period in the current release (`msA:15.`, `msA:17.201.`); the new build strips it.  The stripped form is the
  valid one.  **decide** (keep stripping and warn, or copy literally).

### 2.3 Name indexes
Rows (new / current): personal 15,432 / 15,597, place 2,898 / 2,906, ethnic 3,035 / 3,037.  Compared as (passage, form, name id):

| | in both | only new | only current |
|---|---|---|---|
| personal, Iliad | 6,322 | 16 | 21 |
| personal, scholia | 7,748 | 790 | 950 |
| place, Iliad | 1,046 | 5 | 4 |
| place, scholia | 1,728 | 29 | 38 |
| ethnic, Iliad | 1,997 | 2 | 2 |
| ethnic, scholia | 961 | 11 | 11 |

(Scholia compared with the `.lemma`/`.comment` of the key ignored.)

* **Scholia keys differ.**  The current release indexes `…tlg5026.msA.hmt:9.341.comment@Ὀδυσσέως` and `….lemma@…`, with the part of the
  scholion; the new build uses the key without the part (`…msA.hmt:9.341@Ὀδυσσέως`) and reads lemma and comment as one text.  The
  new keys name no passage of the edition, so a lookup from a text passage to its names misses all scholia.  **fix**: follow the
  current release (key with `.lemma` or `.comment`, occurrence numbers `[n]` within that part).
* **Forms.**  Where a name element holds both readings the current release joins the forms with a space (`Διομήδεα Διομήδει`,
  `Ὀλύμποιο Οὐλύμποιο`, `Ἀχαιοὶ Ἀχαιοί`); the new build gives the form of the diplomatic text only (`Διομήδεα`), and, because of
  1.2.1, `Τρώεσσι:` where the current release has `Τρώεσσι`.  **decide**.
* The current release keeps a trailing space in a few IDs (`urn:cite2:hmt:pers.v1:pers67 `); the new build trims it.  The new
  build is right.
* The new build lets through a bare number as an ID (`Ἀμυδῶνος|402`, `msA 16.288`: an `n` attribute that is not a URN).  It
  warns, the current release gives something else.  **data**.
* `[n]` follows the same rule (only when the form repeats within the passage).

## 3. Block structure and header

* The blocks come in the same order: library, data models, ctsdata, catalog, DSE, codices, images, authlists, commentary, persons,
  places, ethnic groups, relations.  Within `#!ctsdata` the order differs: the new build writes one block per Iliad book (the book,
  then the scholia of that book for each manuscript), all diplomatic first, then all normalized; the current release writes one
  block per text (msA, msB, e3, Anthology, then the scholia manuscripts), diplomatic first, then normalized.  Both are valid;
  a plain `diff` of the two is not usable without sorting.
* Library header: the same, except the release id and the comment lines.  Codices and images are in file-name order.

## 4. What is left, in order

1. DSE: add the data model declaration (2.1); accept the trailing `|` (2.1).
2. Scholia name-index keys with `.lemma`/`.comment` (2.3).
3. Commentary `@` subreferences: keep the white space (2.2).
4. En-space: collapse only ASCII white space (1.2.2).
5. Scholia `div`s without `type="scholion"` (1.1), or fix the two typos in the source.
6. Decide: spaces at element boundaries (1.2.1), name-index forms (2.3), trailing periods of the commentary URNs (2.2).
7. Look at the XML of the 388 passages with extra letters (1.2.3).

## History

* Build 1 (`hmt-2026oooh.cex`) lacked the Venetus B texts and the Anthology and had 66,750 passages.  Venetus B was missing because
  `citation.cex` gave book 8 for files holding book 9 (the app takes the book from the URN, so it found no passages); the
  Anthology because `TEIDivDivLine` was not supported.  Build 2 and `betterB` (69,542 passages) have both.
