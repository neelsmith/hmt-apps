# lemmatizedsearch.html — Lemmatized search

## Summary

Search the lemmata of the lemmatization data set, and see the tokens of a lemma on their manuscript pages.

## User options and display

- Type a lemma or part of one (at least two letters; accents, breathings and capitals do not matter) and press **Search**.
- Matching lemmata are listed as a folding list (accordion), 200 at a time, each with its number of tokens; **Expand all** (the first 30 if there are more) and **Collapse all** buttons.
- The tokens under a lemma are listed 60 at a time; choosing one shows the manuscript page of its passage (normalized text) with the token marked.
- Every manuscript page in the page view has **‹ Previous page** and **Next page ›** buttons: the page before or after in the codex, even one with no indexed text. The marks stay on the passages that match.
- Progress is shown while each data file downloads (the lemmatization file is large).
- **Code spans:** text that a release marks with backticks (Markdown `` `like this` ``) is shown in `<code>` elements, without the backticks, wherever passage text is displayed; a backtick with no partner in its passage is shown as it is. Copied text and CSV keep the Markdown as it is.

## Optional URL parameters

This app keeps its state in a `#` hash, not in query-string parameters; the address follows the search, so bookmarks and Back and Forward work.

- `#q=<string>[&l=<lemma>][&o=<token URN without urn:cts:>]`, e.g. `#q=μηνις&l=μῆνις` — the search string; one lemma opened (`l`); and a token selected (`o`: a token URN such as `…msA.normalized-tokens:1.1.t1`, mapped to its passage `…msA.normalized:1.1`).

## Data sources

- From the release: `#!ctscatalog` and `#!ctsdata` (the texts).
- For the page view of a chosen passage: `#!citerelationset` (the DSE `urn:cite2:hmt:hmtdse.v1:all` and the commentary index `urn:cite2:hmt:commentary.v1:all`, found through `#!datamodels`), `#!datamodels`, `#!citecollections` and `#!citedata` (codex pages and their labels); `#!citelibrary` (release name in the status line).
- Not part of the release: two files from `https://shot.holycross.edu/hmt/lemmatization/`:
  - `lemmata-current.cex` (`token|passage|type|lemma|pos`; punctuation ignored);
  - `lemmata-releases.cex` (`release|date|archive|llm`): its `lemmata-current` row names the archive release the lemmatization was made from, which the app compares with the release loaded, with a warning if they differ.
- The release (`hmt-current.cex`) is fetched when the page opens; if that fails, a saved copy can be dropped on the page or chosen with the file picker. Saved copies of the release and of either lemmatization file can be dropped on the page or chosen with the file picker (several at once).
- **Dropped release:** a release file dropped on the app (or chosen with its file picker) is carried to the apps its links open, so they use it instead of the default release; its name shows in the header as *Release: name*. Plain clicks only; see `notes/links.md`.
- Only the release is carried over to other apps; the lemmatization files are not (they are only used here).

## Output options

None.

## Links

- **Page URN:** the page URN under each page heading links to `codices.html?page=<page URN>`, in a new tab (so your place here is kept).
- **Passage links:** in the page view, each *Iliad* line number (and the number of any other text passage) and each scholion heading ("Scholion 1.13 (main) on 1.9") links to `codices.html?text=<passage URN>`, in a new tab. The passage lists (the buttons you choose a passage from) are not links.
- **Passage links in the list:** the reference at the top of each passage in the list (for example `1.1`) links to `codices.html?text=<passage URN>` (new tab). Clicking elsewhere on the row chooses the passage; Tab to a row and press Enter does the same.
- **Relative links:** the addresses above are relative (`codices.html?…`), so the target is found in the same folder or on the same site. The header checkbox **Relative links** (on by default) makes them go to `https://neelsmith.github.io/hmt-apps/…` instead. See `notes/links.md`.
