// @ts-check
/**
 * The metrical position of every token of a scanned line of the *Iliad*.  A scansion (see `scansion-data.js`) divides a line into
 * syllables and the syllables into six feet; the position of a syllable is its `foot.syllable` id: `1.1` is the first syllable of the
 * first foot, `3.2` the second of the third.  A token (see `tokenize.js`) has the positions of the syllables that its characters
 * are in.  A syllable can hold characters of two tokens (`δ' ἰφ`), and a token can lie in several syllables (`Πηληϊάδεω` is `3.2` to `5.1`).
 * Pure functions; no DOM access.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { tokenizePassage, OMITTED_CHARS } from './tokenize.js';
import { MARK_CHARS } from './text-marks.js';

/**
 * A syllable of a scanned line, with its position.
 * @typedef {Object} Slot
 * @property {number} foot   1 to 6.
 * @property {number} syll   Position in the foot, from 1.
 * @property {string} id     `foot.syll`.
 * @property {string} q      `-` long, `u` short, `x` anceps.
 */

/**
 * The positions of the syllables of a reading, in order.  A syllable starts a foot if it is the first or if its `foot` is true.
 * @param {{foot: boolean, q: string}[]} syllables
 * @returns {Slot[]}
 */
export function syllableSlots(syllables) {
  let foot = 0, syll = 0;
  return syllables.map((s, i) => {
    if (i === 0 || s.foot) { foot++; syll = 0; }
    syll++;
    return { foot, syll, id: `${foot}.${syll}`, q: s.q };
  });
}

/** The characters of a text that count in a comparison: decomposed, with no white space, no quantity marks and none of the characters that are in no token (the backtick).  @param {string} text */
function significant(text) {
  return [...text.normalize('NFD')].filter(c => !/\s/u.test(c) && !MARK_CHARS.includes(c) && !OMITTED_CHARS.includes(c));
}

/**
 * Which syllables each token is in.  The characters of the tokens, taken together, must be those of the syllables (apart from white
 * space and the quantity marks `_ ^ +`, which the scansion leaves out): that is what shows that the scansion is of this text.
 * @param {{id: string, text: string}[]} tokens  From `tokenizePassage`.
 * @param {{text: string}[]} syllables
 * @returns {Map<string, number[]> | null}  Token id to the indexes of its syllables (ascending); null if the texts differ.
 */
export function alignTokens(tokens, syllables) {
  /** @type {number[]} */ const owner = [];
  syllables.forEach((s, i) => { for (const _ of significant(s.text)) owner.push(i); });
  /** @type {Map<string, number[]>} */ const out = new Map();
  let at = 0;
  for (const t of tokens) {
    /** @type {number[]} */ const got = [];
    for (const c of significant(t.text)) {
      if (at >= owner.length) return null;
      if (!got.includes(owner[at])) got.push(owner[at]);
      at++;
    }
    out.set(t.id, got);
  }
  if (at !== owner.length) return null;
  // the characters must agree, not only in number
  const flat = tokens.flatMap(t => significant(t.text)).join('');
  const sy = syllables.flatMap(s => significant(s.text)).join('');
  return flat === sy ? out : null;
}

/**
 * How the position of a token is written: one syllable `2.1`, syllables that follow one another `3.2–5.1`, otherwise the runs separated
 * by commas.
 * @param {Slot[]} slots  From `syllableSlots`.
 * @param {number[]} indexes  Ascending.
 */
export function slotLabel(slots, indexes) {
  if (!indexes.length) return '';
  /** @type {number[][]} */ const runs = [];
  for (const i of indexes) {
    const last = runs[runs.length - 1];
    if (last && i === last[last.length - 1] + 1) last.push(i); else runs.push([i]);
  }
  return runs.map(r => r.length === 1 ? slots[r[0]].id : `${slots[r[0]].id}\u2013${slots[r[r.length - 1]].id}`).join(', ');
}

/**
 * Where the feet of a line begin, in the text of its tokens: before the first character of the first syllable of each foot after the
 * first.  A foot can begin at the start of a word (`θεὰ, | Πηληϊάδεω`: the position is the start of that token) or in the middle of
 * one (`Πηλη|ϊάδεω`: an offset into the token).  Characters that the scansion leaves out (the quantity marks `_ ^ +`) are skipped,
 * so a boundary never comes before one of them.  A boundary at the start of a syllable that holds the end of one word and the
 * beginning of the next (`δ' ἰφ`) is before its first character (`πολλὰς | δ' ἰφθίμους`).
 * @param {{id: string, text: string}[]} tokens  All the tokens of the line, punctuation included.
 * @param {{text: string, foot: boolean}[]} syllables
 * @returns {Map<string, number[]> | null}  Token id to the offsets in its text (UTF-16 code units, ascending) that a bar comes before; null if the tokens are not the text of the syllables.
 */
export function footBreaks(tokens, syllables) {
  if (!alignTokens(tokens, syllables)) return null;
  /** @type {number[]} */ const firstChar = [];     // index of the first significant character of each syllable
  let n = 0;
  syllables.forEach((s, i) => { firstChar[i] = n; n += significant(s.text).length; });
  /** @type {Map<string, number[]>} */ const out = new Map();
  syllables.forEach((s, i) => {
    if (i === 0 || !s.foot) return;
    let start = 0;                                   // index of the first character of the token being looked at
    for (const t of tokens) {
      const len = significant(t.text).length;
      if (firstChar[i] < start + len) {
        const offset = offsetOfChar(t.text, firstChar[i] - start);
        const list = out.get(t.id);
        if (list) list.push(offset); else out.set(t.id, [offset]);
        return;
      }
      start += len;
    }
  });
  return out;
}

/** The offset in `text` of the character that is the k-th significant one (0-origin), or of the first one that contains it.  @param {string} text @param {number} k */
function offsetOfChar(text, k) {
  let counted = 0, at = 0;
  for (const ch of text) {
    const n = significant(ch).length;
    if (n > 0 && counted + n > k) return at;
    counted += n; at += ch.length;
  }
  return text.length;
}

/**
 * The positions of the tokens of a line.
 * @param {string} text  The text of the line, as the release has it (the quantity marks may be in it).
 * @param {{syllables: {text: string, foot: boolean, q: string}[]}} reading  A reading of the line (`recordReading`).
 * @returns {{tokens: import('./tokenize.js').Token[], slots: Slot[], positions: Map<string, {indexes: number[], label: string}>, breaks: Map<string, number[]>} | null}  Null if the reading is not of this text.  `breaks` is from `footBreaks`.
 */
export function lineSlots(text, reading) {
  const tokens = tokenizePassage(text);
  const found = alignTokens(tokens, reading.syllables);
  if (!found) return null;
  const slots = syllableSlots(reading.syllables);
  /** @type {Map<string, {indexes: number[], label: string}>} */ const positions = new Map();
  for (const t of tokens) {
    if (t.type !== 'lexical') continue;
    const indexes = found.get(t.id) ?? [];
    positions.set(t.id, { indexes, label: slotLabel(slots, indexes) });
  }
  return { tokens, slots, positions, breaks: /** @type {Map<string, number[]>} */ (footBreaks(tokens, reading.syllables)) };
}
