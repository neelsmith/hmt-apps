# hexametergrid.html — Hexameter scansion

## Summary

Version 0.1.0. Scans the meter of lines of Homeric verse that you type or paste, and shows each syllable with its metrical value above it. It does not read an HMT release or any other file: the scansion is done in the browser by the rule-based analyzer that `hexametergrid-archive.html` uses (correption and synizesis allowed).

## User options and display

- A text box for the verse, one line of verse on each line of the box. The display updates a moment after you stop typing.
- **Insert Iliad 1.1–1.5** fills the box with five lines of the *Iliad*. **Clear** empties it. **Show caesura** (off by default) adds the main caesura to the display.
- A summary line: how many lines have one reading, several readings, or no scansion.
- Below, a card for each non-empty line, headed with its line number in the box. Each syllable is a column with its value above its text: **–** long, **⏑** short, **×** anceps (the last syllable of the line). A thin rule begins each foot after the first, a wider gap follows the end of each word, and, if **Show caesura** is ticked, **‖** marks the main caesura.
- A line that scans in more than one way (card shaded yellow) is shown once for each reading, labelled "Reading 1 of 2" and so on. A line that cannot be scanned (card shaded red) is shown as typed, with a message.
- The quantity marks `_ ^ +` are removed before scanning, so diplomatic text from an HMT edition can be pasted as it is.

## Optional URL parameters

None.

## Data sources

None. No release is loaded and nothing is sent over the network; the verse comes from the text box.

## Output options

None: the result is the display on the page. (To get the scansion of a whole manuscript as a file, use `hexametergrid-archive.html`.)

## Links

- The header has the usual links to the HMT apps home and to the app's documentation.
- This app makes and receives no links to other apps.
