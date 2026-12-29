// @ts-check
/**
 * Tokenizing the texts of a release, so that later work (lemmatization, meter, indexing to named entities) can refer to
 * tokens with reliable, canonical identifiers rather than to strings of text.  Pure functions; no DOM access.
 *
 * A passage is divided into tokens of two types:
 *
 * - `lexical`: a run of lexical characters.  These are letters, combining marks and digits (Unicode categories L, M, N), and
 *   the five characters in `LEXICAL_EXTRA` that HMT editions use inside or at the end of words and that are *not*
 *   punctuation: plus sign (floating diaeresis), underscore (macron), circumflex (breve), U+2E0C (omission bracket) and
 *   apostrophe U+0027 (Greek elision, so `δ'` is one token).
 * - `punctuation`: any other character that is not white space.  Each such character is a token of its own.
 *
 * The backtick (`) is neither: the scholia use it to mark a quoted letter or word (`` τοῦ `ἔξω` ἐπιρρήματος ``), so it is *omitted*.  Like white
 * space it separates tokens, but it is not a token, has no identifier and is not counted: `ἔξω` is a lexical token with no backtick
 * before or after it.  (`OMITTED_CHARS`.)
 *
 * White space separates tokens and is not part of any.  A token never spans white space or a punctuation character.
 *
 * Identifiers are made within a citable passage.  The lexical tokens are `t1`, `t2`, ... (1-origin).  A punctuation token is
 * identified by the identifier of the lexical token before it with letters added: if `t3` is followed by a comma, the comma
 * is `t3a`; if the comma is followed by a second punctuation character, that is `t3b`; after `z` come `aa`, `ab`, ...  A
 * passage that begins with punctuation has no lexical token before it: those tokens are `t0a`, `t0b`, ...
 *
 * An edition (a text with a diplomatic or normalized exemplar) is tokenized to a text of its own, whose version id is that of
 * the edition with `-tokens` added (`diplomatic` gives `diplomatic-tokens`, `normalized` gives `normalized-tokens`), cited to
 * the token: the first token of *Iliad* 1.1 in the Venetus A is
 * `urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic-tokens:1.1.t1`.  The passages of the edition are the passages of the
 * tokens, so a scholion, which the release cites as `1.28.lemma` and `1.28.comment`, has tokens `1.28.lemma.t1` and
 * `1.28.comment.t1`.  The type of a token is in its identifier: `t` and a number is lexical, anything longer punctuation.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */

/** @typedef {import('./text-index.js').TextIndex} TextIndex */

/**
 * One token of a passage.
 * @typedef {Object} Token
 * @property {string} id    `t1`, `t2`, ... for lexical tokens; `t3a`, `t3b`, ... for punctuation after `t3`.
 * @property {'lexical' | 'punctuation'} type
 * @property {string} text
 * @property {number} start  Offset of the token in the passage (in UTF-16 code units, as `String.prototype.slice` counts).
 * @property {number} end    Offset just after the token, so `passage.slice(start, end)` is `text`.
 */

/** Characters that count as lexical in HMT texts although they are not letters: plus, underscore, circumflex, omission bracket, apostrophe (elision). */
export const LEXICAL_EXTRA = '+_^\u2E0C\u0027';

/** Characters that are in no token: the backtick, which marks quoted text.  They separate tokens, as white space does. */
export const OMITTED_CHARS = '`';

const LEXICAL_RE = /[\p{L}\p{M}\p{N}]/u;
const SPACE_RE = /[\s\p{Z}]/u;

/** Is this character part of a lexical token?  @param {string} ch  One character (a code point). */
export function isLexicalChar(ch) { return LEXICAL_EXTRA.includes(ch) || LEXICAL_RE.test(ch); }

/** Is this character white space (a separator)?  @param {string} ch */
export function isSpaceChar(ch) { return SPACE_RE.test(ch); }

/**
 * Letters for the n-th punctuation token after a lexical token (1-origin): `a` ... `z`, `aa`, `ab`, ... `az`, `ba`, ...
 * @param {number} n
 */
export function alphaSuffix(n) {
  let s = '';
  for (let k = n; k > 0; k = Math.floor((k - 1) / 26)) s = String.fromCharCode(97 + ((k - 1) % 26)) + s;
  return s;
}

/**
 * The tokens of one passage, in order.
 * @param {string} text
 * @returns {Token[]}
 */
export function tokenizePassage(text) {
  /** @type {Token[]} */
  const out = [];
  let lexical = 0;      // lexical tokens so far
  let after = 0;        // punctuation tokens since the last lexical token
  let run = '';         // the lexical token being read
  let at = 0;           // offset of the next character
  let runStart = 0;
  const endRun = () => {
    if (!run) return;
    lexical++; after = 0;
    out.push({ id: `t${lexical}`, type: 'lexical', text: run, start: runStart, end: runStart + run.length });
    run = '';
  };
  for (const ch of text) {            // by code point
    const here = at;
    at += ch.length;
    if (isLexicalChar(ch)) { if (!run) runStart = here; run += ch; continue; }
    endRun();
    if (isSpaceChar(ch) || OMITTED_CHARS.includes(ch)) continue;
    after++;
    out.push({ id: `t${lexical}${alphaSuffix(after)}`, type: 'punctuation', text: ch, start: here, end: at });
  }
  endRun();
  return out;
}

/**
 * The URN of the token text for an edition: the exemplar `diplomatic` or `normalized` of the work-component URN gets `-tokens`
 * added.  Anything else (a version with no exemplar, a text already tokenized) gives null.
 * @param {string} workUrn  `urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:`
 * @returns {string | null}  `urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic-tokens:`
 */
export function tokenTextUrn(workUrn) {
  const m = /^(urn:cts:[^:]+:[^:]+\.(?:diplomatic|normalized))(:)$/.exec(workUrn);
  return m ? m[1] + '-tokens' + m[2] : null;
}

/**
 * A tokenized edition: a text cited to the token, in the shape of a `TextIndex` (`urn`, `refs`, `texts`, `pos`), with the
 * type of each token and the passage it is in.
 * @typedef {TextIndex & {types: ('lexical' | 'punctuation')[], passages: string[]}} TokenText
 */

/**
 * Tokenize a whole edition.  A diplomatic text is tokenized as the release has it (`raw`), so that the reader's choice of
 * whether to show `_`, `^` and `+` does not change the tokens.
 * @param {TextIndex} edition  The text of an exemplar `diplomatic` or `normalized`.
 * @returns {TokenText | null}  Null if the text is not an edition (see `tokenTextUrn`).
 */
export function tokenizeEdition(edition) {
  const urn = tokenTextUrn(edition.urn);
  if (!urn) return null;
  const source = edition.raw ?? edition.texts;
  /** @type {TokenText} */
  const out = { urn, refs: [], texts: [], pos: new Map(), types: [], passages: [] };
  edition.refs.forEach((ref, i) => {
    for (const t of tokenizePassage(source[i])) {
      const tokenRef = `${ref}.${t.id}`;
      if (!out.pos.has(tokenRef)) out.pos.set(tokenRef, out.refs.length);
      out.refs.push(tokenRef);
      out.texts.push(t.text);
      out.types.push(t.type);
      out.passages.push(ref);
    }
  });
  return out;
}

/**
 * The lines of a `#!ctsdata` block for a tokenized text: `<token URN>|<token>`.
 * @param {TokenText} tokens
 * @returns {string[]}
 */
export function tokenCtsData(tokens) {
  return tokens.refs.map((ref, i) => `${tokens.urn}${ref}|${tokens.texts[i]}`);
}

/**
 * The tokenized editions of every edition in a text index, as `diplomatic-tokens` and `normalized-tokens` texts, in the order
 * of the index.
 * @param {Map<string, TextIndex>} textIndex  From `buildTextIndex`.
 * @returns {Map<string, TokenText>}  Token text URN to text.
 */
export function tokenizeAll(textIndex) {
  /** @type {Map<string, TokenText>} */
  const out = new Map();
  for (const edition of textIndex.values()) {
    const t = tokenizeEdition(edition);
    if (t) out.set(t.urn, t);
  }
  return out;
}
