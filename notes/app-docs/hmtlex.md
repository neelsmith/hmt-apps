# hmtlex.html — HMT lexicon

## Summary

Version 0.1.0. Downloads the Liddell-Scott-Jones *Greek-English Lexicon* as a file of markdown articles (`https://shot.holycross.edu/lexica/lsj-articles.cex`, about 40 MB, `seq|urn|key|entry`), makes a lemma of each headword, and lets the user search the lemmata and read the articles. Only articles whose lemma is **attested in the HMT editions** are kept: the lemma must equal, ignoring case and diacritics, a lemma of a `lexical` token of the HMT lemmatization (`https://shot.holycross.edu/hmt/lemmatization/lemmata-current.cex`). It does not read an HMT release.

## User options and display

- **The filter.** Before the search starts, the lemmata of the lemmatization are collected (type `lexical` only), folded (case, diacritics, final sigma), and an article is kept only if its folded lemma is one of them (equality, not substring). The status line says how many articles are kept of how many, e.g. 12,898 of 116,854 (against `scratch/lemmata-current.cex`). The search runs only over the kept articles.
- A search box. The search ignores case and diacritics (breathings, accents, macra and breves) and finds every lemma that **contains** what is typed; it runs as you type.
- The **lemma** of an article is made from its `key`: numeric digits (which tell homographs apart, as in `ἄν2`) are removed; hyphens are removed unless the hyphen is the last character (`ἀασι-φόρος` becomes `ἀασιφόρος`, while the prefix `ἀ-` is unchanged); and the marks of vowel length, macron and breve, are removed (`ἀᾱγής` becomes `ἀαγής`). Other marks of the letters stay.
- Matches are listed in the **Blackwell order**: first the lemma that is the search string, then lemmata that begin with it, then lemmata that contain it, each group alphabetical (ignoring case and diacritics); articles with the same lemma are in order of `seq`.
- Each match is a folding item showing the headword as written (`key`), and the lemma beside it if it is different. Opening an item shows the article. **If there is only one match its article is open; with several matches all are folded.**
- A count says how many lemmata match. At most 300 are listed; a longer list says so and asks for more letters.
- The markdown of an article is shown as HTML: **bold**, *italic*, and backtick spans (the sense markers such as `.I`) as code. Any other text, including any HTML, is shown as written. The URN of the article is shown under it.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags.

- `q` — a search string, searched when the page has loaded. The address follows the search box.

## Data sources

- `https://shot.holycross.edu/lexica/lsj-articles.cex`, downloaded when the page opens. The file's first line must be `seq|urn|key|entry`. Each line is split at its first three `|`, so an article may contain `|`.
- `https://shot.holycross.edu/hmt/lemmatization/lemmata-current.cex` (about 40 MB, `token|passage|type|lemma|pos`), read as a stream while downloading; the status line shows progress. Only the set of lemmata is kept.
- Both are downloaded at once. If a download fails (offline, or the browser does not let the page read the file), saved copies can be dropped anywhere on the page or chosen with the file picker, both files at once or one after the other; each file is recognized by its header line, and the page says which is still needed.

## Output options

None; nothing is saved to a file.

## Links

None. The home and Docs links in the header are absolute.
