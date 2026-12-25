# multitext.html — *Iliad* multitext (with scholia)

## Summary

Version 0.1.2. Reads a passage of the *Iliad* in one (reference) version, with the same lines of every other version that has them in columns beside it, and the scholia of each version with that version. Words that differ from the reference version are shaded.

## User options and display

- **Reference version of the *Iliad***, **Text** (diplomatic or normalized), **Passage** (a line, range or book; the default is `9.1-9.20`) and **Show**, with example buttons and a note on the books the text has.
- A legend explains the shading: words that differ from the reference version are shaded, and `‸` marks a word that a version lacks.
- Two kinds of difference, compared word by word with punctuation ignored. A *minor* difference is a word that differs from the reference's word only in accents, breathings (any combining marks, including the iota subscript), case or final sigma: a light shade (`.diff.minor`). A *significant* difference (anything else, including missing and extra words) keeps the stronger shade. `compareLines` in `src/columns.js` returns minor ones as one segment per word with `minor: true`. A column's heading counts lines with significant differences (`different`) and, separately, lines with only minor ones (`minor`).
- A bar of checkboxes, **Columns shown**, hides or shows each version's column.
- The columns are shown for at most 600 lines.
- Scholia counts and the scholia of each version are shown in its column.
- Header menu **Diacritics**: how the extra diacritics `_` (macron), `^` (breve) and `+` (diaeresis) are shown in diplomatic texts: **Unicode** (the default: combining characters U+0304, U+0306, U+0308), **ASCII** (as encoded) or **None** (left out); normalized texts are never changed. The choice is remembered in the browser.
- Text that a release marks with backticks is shown in `<code>` elements, without the backticks.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags.

- `text` — a CTS URN naming the reference version, optionally the text (`…msA.normalized`) and the passage or range, which is then shown at once. This is the only parameter. The address follows what is shown.

## Data sources

- `#!ctscatalog` and `#!ctsdata`: the texts of every version.
- `#!citerelationset`: the commentary index (`urn:cite2:hmt:commentary.v1:all`, found through `#!datamodels`), linking scholia to *Iliad* passages.
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched from the HMT archive on GitHub when the page opens; if the app was opened by a link from an app that holds a dropped release, that release is used instead. If loading fails, a saved copy can be dropped anywhere on the page or chosen with the file picker.
- A dropped or chosen release is named in the header (*Release: name*) and carried to the apps this one's links open (plain clicks only).

## Output options

None.

## Links

- Each *Iliad* line number, and each scholion heading, links to `manuscripts.html?text=<passage URN>`, in a new tab.
- Links are relative (`manuscripts.html?…`) by default; the header checkbox **Relative links** switches them to `https://neelsmith.github.io/hmt-apps/…`. The choice is remembered where the browser allows. The home and Docs links in the header are always absolute.

## Layout

Same layout as physical-text.html: the release status is a small muted line (no box), the choices (including the Diacritics menu) flow in one row, and the Passage box is compact with its Show button beside it.
