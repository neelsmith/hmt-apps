# lemmatizationcheck.html — Lemmatization check

## Summary

Version 0.1.0. Compares every lemma of the HMT lemmatization with the lemmata made from the headwords of the Liddell-Scott-Jones lexicon (made as in `hmtlex.html`), and lists the lemmata that have **no article** in the lexicon. Each lemma unfolds to the forms attested for it, and each form to its occurrences. It reads an HMT release only for the text of passages.

## User options and display

- **Texts**: *All texts* or *Iliad only*. With *Iliad only* only the tokens of the Iliad texts (`tlg0012.tlg001`) are counted: a lemma with no token there is not listed, and the forms, passage counts and occurrences are those of the Iliad tokens.
- **List lemmata and forms**: *alphabetically* (ignoring case and diacritics) or *by number of passages* (most first, then alphabetical). The choice applies to the list of lemmata and to the forms inside each.
- A line says how many lemmata have no article, of how many lemmata the lemmatization has. The status line gives the number of lexical tokens, lemmata and lexicon lemmata compared.
- Each **lemma** is a folding item showing the lemma, its number of forms, and the number of passages and tokens in scope. The first 300 are listed; a button shows 300 more.
- Opening a lemma lists its **forms**, as written in the tokens (Ζηνοδότου and Ζηνόδοτος are different forms), each with its passages and tokens. Opening a form lists its **occurrences**. Each shows the URN of the passage (a link that opens it in `manuscripts.html`, as that app's `text` parameter; it follows the app's "Relative links" switch), the token number and the part of speech, then the **text of the passage** (the normalized edition in the HMT release, the text that was lemmatized) with the token highlighted. A scholion shows its `lemma` and `comment` parts, the token marked in the part it is in. The token is found as in `lemmatizedsearch.html` (by its number, else by its string). If the release is not loaded, or lacks the passage, the URN and the token are shown with a note; if the token is not found in the text, a note says so.
- How the comparison works: the lemma of an article is made from its `key` (digits and inner hyphens removed, macra and breves stripped); a lemma of the lemmatization has an article if its folded form (no case, diacritics, punctuation or digits; final sigma as σ) equals the folded lemma of some article. Only tokens of type `lexical` count. A number of passages counts each passage of a text once.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags.

- `scope` — `iliad` for *Iliad only*; anything else is *All texts*.
- `sort` — `count` for ordering by number of passages; anything else is alphabetical.
- The address follows the options.

## Data sources

- `https://shot.holycross.edu/lexica/lsj-articles.cex` (`seq|urn|key|entry`) and `https://shot.holycross.edu/hmt/lemmatization/lemmata-current.cex` (`token|passage|type|lemma|pos`, about 40 MB, read as a stream with progress shown), both downloaded when the page opens.
- The HMT release (`hmt-current.cex`, or the release that the app which opened this one holds, as in the other apps), loaded with the other two. It is needed only for the text of passages: if it cannot be loaded the check still runs and a note says so. The release should be the one the lemmatization was made from.
- If a download fails, saved copies can be dropped on the page or chosen with the file picker, any number at once or one after the other; each is recognized by its first lines, and the page says which of the lexicon and lemmatization is still needed. A release dropped after the page has started is used at once.

## Output options

None; nothing is saved to a file.

## Links

The URN of each passage links to `manuscripts.html?text=<passage URN>`, in a new tab. The footer links to `hmtlex.html` (relative). The home and Docs links in the header are absolute.
