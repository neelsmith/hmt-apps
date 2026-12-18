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
import { tokenizePassage } from './tokenize.js';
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

/** The characters of a text that count in a comparison: decomposed, with no white space and no quantity marks.  @param {string} text */
function significant(text) {
  return [...text.normalize('NFD')].filter(c => !/\s/u.test(c) && !MARK_CHARS.includes(c));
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
 * The positions of the tokens of a line.
 * @param {string} text  The text of the line, as the release has it (the quantity marks may be in it).
 * @param {{syllables: {text: string, foot: boolean, q: string}[]}} reading  A reading of the line (`recordReading`).
 * @returns {{tokens: import('./tokenize.js').Token[], slots: Slot[], positions: Map<string, {indexes: number[], label: string}>} | null}  Null if the reading is not of this text.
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
  return { tokens, slots, positions };
}
