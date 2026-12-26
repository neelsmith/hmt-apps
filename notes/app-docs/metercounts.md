# metercounts.html — meter counts

Version 0.1.0. Like `stringcounter.html`, but the search is by metrical position as in `stringformeter.html`.

## Behaviour

- Search box, mode radios (begins with, ends with, follows, precedes; disabled for a range) and manuscript menu (versions of the *Iliad* with at least one accepted scansion, the Venetus A to start with) as in `stringformeter.html` (`parseSlotQuery`, `scannedLine`, `tokensAt` in `src/string-for-meter.js`). The scanned lines of a manuscript are read when it is first used (about a second and a half for the Venetus A).
- A bar chart of the word forms (folded tokens) found, each bar the number of occurrences, as in the string counter (`sortCounts`, `atLeast`, `toCsv`, `niceTicks` from `src/stringcounter.js`): sort alphabetically or by count, a minimum count, a table, fold the chart, CSV download (`meter-counts-<query>-<mode>.csv`).
- Clicking a bar (or a word in the table) lists its passages in the left column, formatted as in `stringformeter.html`: the metrical position of the word in bold, the passage in parentheses (a link), the page, and the line around the word with the word marked. Choosing a row shows the page on the right as `meterforstring.html` does: scanned lines (as `scansion.html`), the syllables of the matching words shaded; scholia as plain text. A checkbox shows caesura markers.
- Location hash `#q=…&mode=…&m=<version URN>[&order=count][&min=<n>][&b=<token>][&p=<passage>]`.
