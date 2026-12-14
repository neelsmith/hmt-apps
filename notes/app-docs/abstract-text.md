# abstract-text.html — Abstract text reader

## Summary

Read a text of a manuscript by passage, not by manuscript page. Choose a manuscript and one of its texts, name a passage, and move forward or back by that many passages. A scholion is shown with the *Iliad* lines it comments on; a line of the *Iliad* with the number of scholia on it.

## User options and display

- **Manuscript:** the codices of the release that have at least one online text. A text belongs to a codex when the DSE records put a passage of it on a page of the codex (so the Venetus A has the *Iliad*, the Anthology and the six groups of scholia).
- **Text:** the texts of the chosen manuscript, in the order of the CTS catalog, named by the title of the work (with the version's label when a manuscript has two texts of one title). The passage box appears when a text is chosen, with its first ten passages filled in, clickable examples (a passage, a range, a whole book or other top-level division) and a note of the books the text has.
- **Edition:** a separate choice, **normalized** (the default) or **diplomatic**. A text that lacks the chosen edition is shown in the one it has, with a note. Changing the edition re-runs the display.
- **Passage:** a passage (`1.5`), a range (`1.1-1.10`, `1.1-10`), a whole book (`1`), or any part of the reference that more than one passage lies under (`9.387`, the poem 387 of book 9 of the Anthology, also at the ends of a range). For a scholion the passage is the scholion (`1.28`, with lemma and comment together), not its lemma or comment. Passages follow the order of the text. At most 1,000 passages are shown at once.
- **Not by page:** the passages are shown in the order of the text, with nothing about manuscript pages. **‹ Previous N** and **Next N ›** (above and below the passages) move by *N* passages, where *N* is how many passages the reader last asked for with **Show** (ten lines of the *Iliad* shown: ten lines forward or back). The passage box follows (`1.10-1.19`). The last range may be shorter; at the first and last passage the button is disabled. A line beside the buttons says which passages of how many are shown.
- **Scholion:** under each scholion are the lines it comments on (from the commentary index), in the text of the version the index names and in the edition chosen (else the first the version has), each line with its reference. A relation may have a subreference (`@word`), shown in quotation marks after the reference. At most 40 lines are shown for one relation (a note counts the rest). A relation to a passage that cannot be found, or to a version with no online text, is named with the reason; a scholion with no relation says so.
- ***Iliad* line:** each line has a badge with the number of scholia indexed to it in the version being read; clicking it unfolds the scholia (lemma, comment), in the chosen edition. **Unfold all scholia** opens or folds all of them. The summary counts the distinct scholia on the passage.
- **Quantity marks:** the header switch applies to the diplomatic edition, as in the other text apps.
- **Code spans:** text that a release marks with backticks (Markdown `` `like this` ``) is shown in `<code>` elements, without the backticks. A backtick with no partner in its passage is shown as it is.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags.

- `text` — a CTS URN naming a version of any text of a manuscript, optionally its edition, optionally a passage or range, which is shown at once. Example: `?text=urn:cts:greekLit:tlg5026.msA.hmt.diplomatic:1.1-1.10`. The manuscript is the one the DSE puts the text on.
- Showing a passage (or moving to another) writes `?text=…` (text, edition and passage) into the address, so the address is a bookmark of what is on the screen.
- `page` and `image` are not used here.

## Data sources

- `#!ctscatalog` and `#!ctsdata`: the texts, their titles and editions.
- `#!citerelationset`: the DSE (`urn:cite2:hmt:hmtdse.v1:all`), which places the texts on the manuscripts, and the commentary index (`urn:cite2:hmt:commentary.v1:all`, found through `#!datamodels`), linking scholia to *Iliad* passages.
- `#!datamodels`, `#!citecollections` and `#!citedata`: the codices.
- `#!citelibrary`: the release name in the status line.
- The release (`hmt-current.cex`) is fetched when the page opens; if that fails, a saved copy can be dropped on the page or chosen with the file picker.
- **Dropped release:** a release file dropped on the app (or chosen with its file picker) is carried to the apps its links open, so they use it instead of the default release; its name shows in the header as *Release: name*. Plain clicks only; see `notes/links.md`.

## Output options

None.

## Links

- **Passage links:** the reference of every passage (an *Iliad* line, a scholion, a line of another text, a line under a scholion, the heading of a scholion under an *Iliad* line, and the "Comments on …" heading) links to `codices.html?text=<passage URN>`, in a new tab. The menus and Previous/Next are not links.
- **Relative links:** the addresses above are relative (`codices.html?…`), so the target is found in the same folder or on the same site. The header checkbox **Relative links** (on by default) makes them go to `https://neelsmith.github.io/hmt-apps/…` instead. See `notes/links.md`.

## Code

`src/abstract-text.js` (menus of texts by manuscript, units of a text, resolving a reference, moving by a number of passages, the lines a scholion comments on; tested in `test/abstract-text.test.js`) and `src/apps/abstract-text/`.
