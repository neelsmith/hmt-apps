// @ts-check
/**
 * Vowel length from the headwords of the Liddell-Scott-Jones lexicon, to settle scansions.  The `key` of an article is the headword, and
 * it sometimes marks the natural length of an α, ι or υ with a macron (long) or a breve (short): `ἀᾱγής`, `ἄᾰτος`.  This module reads
 * those marks and offers them as hints for the vowels that the rules of `hexameter.js` leave open (see `Hexameter.sites`).
 *
 * A hint is taken from a headword only when the word is that headword (ignoring case and diacritics), or when the word shares with it the
 * stem up to and including the vowel: the shared beginning covers all but at most three letters of the headword, and the vowel is not
 * among the last two letters of the headword (an ending, whose length varies with the form).  If the headwords that qualify disagree, there is no hint.
 * It is a heuristic for an experiment: nothing here knows the inflection of a word.
 *
 * Pure functions; no DOM access.  Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { fold } from './stringsearch.js';
import { LEXICON_HEADER } from './lsj-lexicon.js';

/**
 * @typedef {Object} MarkedKey  A headword with the length marks of its vowels.
 * @property {string} key      As written.
 * @property {string} folded   The letters of the headword, lower case, no diacritics, no hyphens or digits.
 * @property {Map<number, '+' | '-'>} marks   Offset in `folded` of an α, ι or υ to `+` (long) or `-` (short).
 */

/**
 * The marks of a headword.  Only the first word of a key is read (a key can have a comma and more), and only α, ι and υ count.
 * @param {string} key
 * @returns {MarkedKey}
 */
export function markedKey(key) {
  const first = key.trim().split(/[\s,;]/)[0] ?? '';
  const nfd = first.replace(/\p{N}/gu, '').normalize('NFD');
  /** @type {Map<number, '+' | '-'>} */ const marks = new Map();
  let folded = '';
  /** @type {string[]} */ const groups = [];
  for (const ch of nfd) {
    if (/\p{M}/u.test(ch) && groups.length) groups[groups.length - 1] += ch; else groups.push(ch);
  }
  for (const g of groups) {
    const base = g[0];
    if (base === '-' || !/\p{L}/u.test(base)) continue;
    const f = fold(base);
    if (!f) continue;
    const at = folded.length;
    folded += f;
    if ('\u03b1\u03b9\u03c5'.includes(f)) {
      if (g.includes('\u0304')) marks.set(at, '+');
      else if (g.includes('\u0306')) marks.set(at, '-');
    }
  }
  return { key: key.trim(), folded, marks };
}

/**
 * The headwords of a lexicon file that mark a length, from the `key` column (`seq|urn|key|entry`; only the first three `|` matter).
 * @param {string} text
 * @returns {MarkedKey[]}
 * @throws {Error} If the header line is not `seq|urn|key|entry`.
 */
export function parseMarkedKeys(text) {
  const lines = text.split(/\r?\n/);
  const first = (lines.shift() ?? '').replace(/^\uFEFF/, '').trim();
  if (first !== LEXICON_HEADER) throw new Error(`the first line should be “${LEXICON_HEADER}”, not “${first.slice(0, 40)}”`);
  /** @type {MarkedKey[]} */ const out = [];
  for (const line of lines) {
    if (!line.trim() || line.startsWith('//')) continue;
    const a = line.indexOf('|'), b = line.indexOf('|', a + 1), c = line.indexOf('|', b + 1);
    if (a < 0 || b < 0 || c < 0) continue;
    const k = line.slice(b + 1, c);
    if (!/[\u0304\u0306]/.test(k.normalize('NFD'))) continue;   // no mark: nothing to learn
    const m = markedKey(k);
    if (m.marks.size && m.folded) out.push(m);
  }
  return out;
}

/**
 * @typedef {Object} LengthIndex
 * @property {Map<string, MarkedKey[]>} exact   By folded headword.
 * @property {Map<string, MarkedKey[]>} byStart  By the first two letters of the folded headword.
 * @property {number} size
 */

/** @param {MarkedKey[]} keys @returns {LengthIndex} */
export function buildLengthIndex(keys) {
  /** @type {Map<string, MarkedKey[]>} */ const exact = new Map(), byStart = new Map();
  const add = (/** @type {Map<string, MarkedKey[]>} */ m, /** @type {string} */ k, /** @type {MarkedKey} */ v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
  for (const k of keys) { add(exact, k.folded, k); add(byStart, k.folded.slice(0, 2), k); }
  return { exact, byStart, size: keys.length };
}

/**
 * @typedef {Object} LengthHint
 * @property {'+' | '-'} sign  `+` long, `-` short.
 * @property {string} key      The headword the length comes from (the first, if several agree).
 */

/**
 * The natural length of the vowel at `offset` of a word, from the headwords.
 * @param {LengthIndex} index
 * @param {string} word    Lower case, no diacritics (as `Hexameter.sites` gives it).
 * @param {number} offset
 * @returns {LengthHint | null}  Null if no headword speaks to it, or the headwords disagree.
 */
export function lengthHint(index, word, offset) {
  const w = fold(word);
  if (w.length !== word.length) return null;
  /** @type {MarkedKey[]} */ let sources = [];
  for (const k of index.exact.get(w) ?? []) if (k.marks.has(offset)) sources.push(k);
  if (!sources.length) {
    for (const k of index.byStart.get(w.slice(0, 2)) ?? []) {
      if (!k.marks.has(offset)) continue;
      let L = 0;
      while (L < w.length && L < k.folded.length && w[L] === k.folded[L]) L++;
      if (L >= offset + 1 && L >= k.folded.length - 3 && offset <= k.folded.length - 3) sources.push(k);
    }
  }
  if (!sources.length) return null;
  const signs = new Set(sources.map(k => k.marks.get(offset)));
  if (signs.size !== 1) return null;
  return { sign: /** @type {'+' | '-'} */ ([...signs][0]), key: sources[0].key };
}
