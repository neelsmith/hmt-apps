# hexameterpluslsj.html — Hexameter scansion with LSJ (experiment)

Works as `hexametergrid.html` (type or paste lines of verse; each syllable is shown with its quantity; readings, caesura option, the same display and colours), with one addition: when the rules scan a line in more than one way, it consults the Liddell-Scott-Jones lexicon to narrow the readings.

## How the lexicon is used
- The lexicon (`https://shot.holycross.edu/lexica/lsj-articles.cex`, ~40 MB, `seq|urn|key|entry`) is downloaded when the page opens (status line in the header; or drop/choose a saved copy if the download fails). Until it is in, and if it cannot be loaded, the app is `hexametergrid.html`. Only the `key` column is read.
- The `key` (headword) sometimes has a macron (long) or breve (short) on a vowel: `ἀᾱγής`, `ἄᾰτος` (precomposed or combining characters). Only α, ι and υ are used; a hyphen, digits and anything after the first word of a key are ignored.
- The rules (`src/hexameter.js`) leave a single α, ι or υ "open" when it is not long by position (or by being a diphthong, or a circumflex); the second reading of a line comes from such a vowel. `Hexameter.sites(line)` lists these vowels (cluster, word, place in the word); `analyse(line, {hints})` accepts `hints` (cluster index to `+` long or `-` short) and applies them to open vowels only.
- `lengthHint` (`src/lsj-length.js`): a vowel gets a length from the headwords if the word is the headword (ignoring case, accents and final sigma), or shares the stem up to and including the vowel with a headword: the shared beginning must cover all but at most three letters of the headword, and the vowel must not be among the last two letters of the headword (an ending, whose length varies). If the qualifying headwords disagree there is no hint. Nothing in it knows how a word is inflected: it is a heuristic, which is why this is an experiment.
- `scanWithLsj` (`src/hexameter-lsj.js`): for a line with two or more readings, the hints of its words are tried one after another; one is kept only if it changes the readings and leaves at least one. It stops at one reading. The card says "LSJ narrowed 2 readings to 1: υ of ἀδάκρῠτος short"; a hint that would leave no reading is listed in red as not used, and the rules' readings stay. Lines with one reading, or none, are never touched.
- The summary line counts the lines settled by the LSJ.

## Data sources / links
Only the LSJ file. No release is read. No links to or from other apps. Nothing in the line is sent anywhere.

## Limits
Lemmas are not looked up for forms: a word whose stem differs from the headword (irregular forms, augments, reduplication, contraction) gets no hint. Only α, ι, υ single vowels. Homographs that disagree give no hint.
