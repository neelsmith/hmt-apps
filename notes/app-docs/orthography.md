# orthography.html — Orthography check

## Summary

Version 0.1.0. Checks every word of every **normalized** edition in a release (the Iliad, the scholia and the other texts that have a `normalized` exemplar) for two kinds of orthographic error, lists the words that fail each check, and shows where each occurs. Spec: `notes/specs/orthography.md`.

## User options and display

- **List the words**: *alphabetically* (ignoring case and diacritics) or *by number of occurrences* (most first, then alphabetical). The choice applies to both lists.
- Two lists, each a folding item headed by its check with the number of words and of their occurrences. **Both are folded when the page opens**; click one to unfold it:
  1. *Words that start with a vowel but have no breathing mark.* The first letter (ignoring accents and other marks) is one of α ε η ι ο υ ω, and neither it nor, when that is a vowel too, the second letter has a smooth or rough breathing (a diphthong has its breathing on the second vowel: `αὐτός`, `εἰ` pass). A word starting with `ρ` is not checked.
  2. *Words that start with a character that is not a letter.* The first character is a digit, a mark of punctuation or any other character. The commonest on `hmt-2026o.cex` are spacing breathing marks written before the letter instead of on it (`᾿Αλέξανδρον`), and numerals and similar marks (`‡καὶ`).
- The first list opens to **subgroups by initial letter** (α ε η ι ο υ ω, ignoring accents and case), each with its number of words and occurrences, folded; a letter opens to its words. The second list opens to its words directly.
- A **word** is what lies between spaces (and backticks: the scholia put a backtick before and after a quoted letter or word, and the backtick is no part of it, so `` ἀντι τοῦ `ἔξω` ἐπιρρήματος `` has the words ἔξω and ἐπιρρήματος), without punctuation at its end (an elision mark stays; a trailing `.` or `,` is dropped): `οὐδ` and `οὐδ,` are one word. A run with no letter or digit is not a word. Words are listed as written: `Αρισταρχος` and `αρισταρχος` are two.
- Each word is a folding item (changing the order redraws what is open, and keeps the open letters) with its number of occurrences (and of passages, if different). Opening it lists the occurrences in the order of the release: the **passage reference** (the version-level passage URN, a link that opens `manuscripts.html` on the passage with the URN as its `text` parameter, in a new tab; it follows the "Relative links" switch), `lemma` or `comment` for the part of a scholion, and the text of the passage with the word highlighted.
- The first 300 words of each list (or letter) are shown; a button shows 300 more.

## Optional URL parameters

Query-string parameters (`?name=value`), never `#` tags.

- `sort` — `count` orders by number of occurrences; anything else is alphabetical. The address follows the menu.

## Data sources

The HMT release: `hmt-current.cex`, downloaded when the page opens (or the release held by the app that opened this one); a saved copy can be dropped on the page or chosen with the file picker if the download fails. On `scratch/hmt-2026o.cex`: 348,231 words in 34,771 passages of 12 normalized texts; 5,665 words (13,622 occurrences) without a breathing, 264 words (306 occurrences) not starting with a letter.

## Output options

None; nothing is saved to a file.

## Links

The passage references link to `manuscripts.html?text=<passage URN>`; the footer links to `manuscripts.html`. The home and Docs links in the header are absolute.
