Now I want an app `orthography.html`. It should check all tokens in normalized editions for the following kinds of orthographic errors.

1. words starting with a vowel or vowel sequence without a breathing mark.
2. words starting with a non-alphabetic character.

For each check, list the erroneous words, giving users the option of sorting the lists alphabetically or by count. Clicking on an individual word should unfold a list of the passages. Show the text of the passage with the token highlighted; make the passage reference a link to `manuscripts.html` with the passage URN as the `text` parameter value.