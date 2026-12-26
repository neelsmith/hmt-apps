I want to build a new app `meterforstring.html`.

It has a search box similar to `stringsearch.html` except that it has no options for text: it `meterforstring.html`  *only* searches *Iliad* text. Search omits all accents and breathings, and is case insensitive.

Results are listed in a column on the left like `stringsearch.html`. The display of results differs in only one way. Where `stringsearch.html` shows the text of the passage with text highlighted, `meterforstring.html` shows a metrical template for a hexameter with the search result inserted at the proper location.

The template looks like this

¯ ⏔ | ¯ ⏔ | ¯ ⏔ | ¯ ⏔ | ¯ ⏔ | ¯ ×

Searching for ἀπομηνίσαντος finds a matching text at Iliad 9.426 in the Venetus A. The token ἀπομηνίσαντος is token t5 in this list, at metrical slot 4.2-6.2. Overlaying the token on the metrical template yields:

¯ ⏔ | ¯ ⏔ | ¯ ⏔ | ¯ ἀπο|μηνί|σαντος

If I searched for ἄναξ and looked at the result for Iliad 1.7 in the Venetus A, I would see that it is token t3 at metrical slot 2.3-3.1. To overlay this on the template properly, I have to use the breve character `⏑` for syllable 3.2:

¯ ⏔ | ¯ ⏑ ἄ|ναξ ¯ | ¯ ⏔ | ¯ ⏔ | ¯ ×

Selecting the result in the left column should show the same display in the right column that `stringsearch.html` uses.