// @ts-check
/**
 * Orthographic checks of the words of the normalized editions of a release:
 *
 * - `breathing`: a word that starts with a vowel, or a vowel sequence, without a breathing mark (smooth or rough) on its first
 *   vowel, or on its second when that is a vowel too (the breathing of a diphthong is on the second vowel);
 * - `nonalpha`: a word that starts with a character that is not a letter.
 *
 * A *word* is a run of characters between spaces (and backticks, which mark quoted text: `ἀντι τοῦ `ἔξω` ἐπιρρήματος` has the words ἔξω and ἐπιρρήματος, without the backticks), without any punctuation at its end (an elision mark stays), so that `οὐδ` and
 * `οὐδ,` are one word; a run with no letter or digit at all (a stray mark of punctuation) is not a word.  Pure functions; no DOM access.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { fold } from './stringsearch.js';
import { exemplarName } from './text-index.js';
import { OMITTED_CHARS } from './tokenize.js';

/** The checks, in the order shown. */
export const CHECKS = /** @type {const} */ ([
  { id: 'breathing', label: 'Words that start with a vowel but have no breathing mark' },
  { id: 'nonalpha', label: 'Words that start with a character that is not a letter' },
]);

const VOWELS = /^[αεηιουω]$/;
const BREATHING = /[\u0313\u0314\u0343\u0485\u0486]/;

/** Clusters of base letter + combining marks of the start of a word, at most `n`. @param {string} word @param {number} n */
function startClusters(word, n) {
  const d = word.normalize('NFD');
  /** @type {string[]} */ const out = [];
  for (const ch of d) {
    if (/^\p{M}$/u.test(ch) && out.length) out[out.length - 1] += ch;
    else { if (out.length === n) break; out.push(ch); }
  }
  return out;
}

/** What a word is made of: anything but white space and the characters that are in no token. */
const WORD_RE = new RegExp(`[^\\s${OMITTED_CHARS.replace(/[\\\]^-]/g, '\\$&')}]+`, 'g');

/** The words of a text, with their positions: `{word, start, end}`; `text.slice(start, end) === word`. @param {string} text */
export function wordsOf(text) {
  /** @type {{word: string, start: number, end: number}[]} */ const out = [];
  for (const m of text.matchAll(WORD_RE)) {          // a backtick marks quoted text and is no part of a word (see tokenize.js)
    const raw = m[0];
    const start = /** @type {number} */ (m.index);
    let end = raw.length;
    while (end > 0 && !/[\p{L}\p{M}\p{N}'’ʼ᾽]$/u.test(raw.slice(0, end))) end--;     // punctuation at the end is not part of the word
    const word = raw.slice(0, end);
    if (!/[\p{L}\p{N}]/u.test(word)) continue;
    out.push({ word, start, end: start + end });
  }
  return out;
}

/**
 * Which checks a word fails.
 * @param {string} word
 * @returns {('breathing' | 'nonalpha')[]}
 */
export function checkWord(word) {
  const first = word.normalize('NFD').codePointAt(0);
  if (first === undefined) return [];
  if (!/^\p{L}$/u.test(String.fromCodePoint(first))) return ['nonalpha'];
  const [a, b] = startClusters(word, 2);
  if (!VOWELS.test(a[0].toLowerCase())) return [];
  if (BREATHING.test(a)) return [];
  if (b !== undefined && VOWELS.test(b[0].toLowerCase()) && BREATHING.test(b)) return [];
  return ['breathing'];
}

/**
 * @typedef {Object} Occurrence
 * @property {string} text    Work-component URN of the normalized text (`urn:cts:greekLit:tlg0012.tlg001.msA.normalized:`).
 * @property {number} i       Position of the passage in the text.
 * @property {number} start   Position of the word in the passage text.
 * @property {number} end
 */

/**
 * @typedef {Object} WordGroup  One written word that fails a check, and where it is.
 * @property {string} word
 * @property {string} folded
 * @property {number} count         Occurrences.
 * @property {number} passages      Distinct passages.
 * @property {Occurrence[]} occurrences  In the order of the release.
 */

/**
 * Check every word of every normalized text of a release.
 * @param {Map<string, import('./text-index.js').TextIndex>} textIndex
 * @returns {{texts: number, passages: number, words: number, checks: Record<'breathing' | 'nonalpha', WordGroup[]>}}  Each list is alphabetical.
 */
export function checkTexts(textIndex) {
  /** @type {Record<string, Map<string, WordGroup>>} */
  const found = { breathing: new Map(), nonalpha: new Map() };
  let texts = 0, passages = 0, words = 0;
  for (const t of textIndex.values()) {
    if (exemplarName(t.urn) !== 'normalized') continue;
    texts++;
    for (let i = 0; i < t.texts.length; i++) {
      passages++;
      /** @type {Set<string>} */ const here = new Set();
      for (const w of wordsOf(t.texts[i])) {
        words++;
        for (const kind of checkWord(w.word)) {
          let g = found[kind].get(w.word);
          if (!g) { g = { word: w.word, folded: fold(w.word) || w.word, count: 0, passages: 0, occurrences: [] }; found[kind].set(w.word, g); }
          g.count++;
          if (!here.has(kind + '|' + w.word)) { here.add(kind + '|' + w.word); g.passages++; }
          g.occurrences.push({ text: t.urn, i, start: w.start, end: w.end });
        }
      }
    }
  }
  return { texts, passages, words, checks: { breathing: orderWords([...found.breathing.values()], 'alpha'), nonalpha: orderWords([...found.nonalpha.values()], 'alpha') } };
}

/**
 * Order the words: alphabetically (ignoring case and diacritics; the written form decides between equals), or by number of
 * occurrences, most first (then alphabetical).
 * @param {WordGroup[]} list
 * @param {'alpha' | 'count'} by
 * @returns {WordGroup[]}  A new array.
 */
export function orderWords(list, by) {
  const alpha = (/** @type {WordGroup} */ a, /** @type {WordGroup} */ b) => (a.folded !== b.folded ? (a.folded < b.folded ? -1 : 1) : a.word < b.word ? -1 : a.word > b.word ? 1 : 0);
  return [...list].sort(by === 'count' ? (a, b) => b.count - a.count || alpha(a, b) : alpha);
}
