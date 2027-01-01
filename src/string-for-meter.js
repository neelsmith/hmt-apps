// @ts-check
/**
 * Logic for `stringformeter.html`: the inverse of `meterforstring.html`.  Given a metrical position (`3.2`) or a range of them
 * (`3.2-5.2`), find the tokens of the scanned lines of the *Iliad* that lie there.  A single position is matched four ways: a
 * token that `begins` with the syllable at that position, `ends` with it, `follows` it (begins with the next syllable of the line),
 * or `precedes` it (ends with the syllable before it).  A range matches the tokens that begin at its first position and end at its
 * last.  Pure functions; no DOM access.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { lineSlots } from './metrical-slots.js';

/** The four ways to match a single position. */
export const SLOT_MODES = /** @type {const} */ (['begins', 'ends', 'follows', 'precedes']);

/**
 * @typedef {Object} SlotQuery
 * @property {string} from  The position, `foot.syllable`.
 * @property {string | null} to  The last position of a range, null for a single position.
 */

/**
 * Read a position or a range: `3.2`, `3.2-5.2` (a hyphen or an en dash, with or without spaces).  A foot is 1 to 6 and a syllable 1 to 4.
 * @param {string} input
 * @returns {{query: SlotQuery} | {error: string}}
 */
export function parseSlotQuery(input) {
  const text = String(input ?? '').trim();
  if (!text) return { error: 'Enter a position such as 3.2, or a range such as 3.2-5.2.' };
  const m = /^(\d+)\.(\d+)(?:\s*[-\u2010-\u2015]\s*(\d+)\.(\d+))?$/.exec(text);
  if (!m) return { error: `“${text}” is not a position (foot.syllable, such as 3.2) or a range (3.2-5.2).` };
  const ok = (/** @type {string} */ f, /** @type {string} */ s) => Number(f) >= 1 && Number(f) <= 6 && Number(s) >= 1 && Number(s) <= 4;
  if (!ok(m[1], m[2]) || (m[3] !== undefined && !ok(m[3], m[4]))) return { error: 'A foot is 1 to 6, and a syllable 1 to 4.' };
  return { query: { from: `${Number(m[1])}.${Number(m[2])}`, to: m[3] === undefined ? null : `${Number(m[3])}.${Number(m[4])}` } };
}

/**
 * @typedef {Object} LineToken
 * @property {string} id
 * @property {string} text
 * @property {number} start  Offsets in the text of the line.
 * @property {number} end
 * @property {number} first  Index of the first syllable of the token, in the line.
 * @property {number} last   Index of the last one.
 * @property {string} label  The position of the token as the metrical-slot display writes it (`4.2–6.2`).
 */

/**
 * @typedef {Object} ScannedLine
 * @property {string} text    The text of the line.
 * @property {string[]} slots  The position ids of its syllables, in order (`1.1`, `1.2`, …).
 * @property {string[]} quantities  The quantities of its syllables, in order: `-` long, `u` short, `x` anceps.
 * @property {LineToken[]} tokens  Its lexical tokens that have positions.
 */

/**
 * The tokens of a scanned line with their positions.
 * @param {string} text
 * @param {{syllables: {text: string, foot: boolean, q: string}[]}} reading
 * @returns {ScannedLine | null}  Null if the reading is not of this text.
 */
export function scannedLine(text, reading) {
  const l = lineSlots(text, reading);
  if (!l) return null;
  /** @type {LineToken[]} */ const tokens = [];
  for (const t of l.tokens) {
    if (t.type !== 'lexical') continue;
    const p = l.positions.get(t.id);
    if (!p || !p.indexes.length) continue;
    tokens.push({ id: t.id, text: t.text, start: t.start, end: t.end, first: p.indexes[0], last: p.indexes[p.indexes.length - 1], label: p.label });
  }
  return { text, slots: l.slots.map(s => s.id), quantities: l.slots.map(s => s.q), tokens };
}

/**
 * The tokens of a line that match a query.
 * @param {ScannedLine} line
 * @param {SlotQuery} query
 * @param {'begins' | 'ends' | 'follows' | 'precedes'} [mode]  For a single position; a range ignores it.
 * @returns {LineToken[]}
 */
export function tokensAt(line, query, mode = 'begins') {
  const from = line.slots.indexOf(query.from);
  if (from < 0) return [];
  if (query.to !== null) {
    const to = line.slots.indexOf(query.to);
    if (to < 0) return [];
    return line.tokens.filter(t => t.first === from && t.last === to);
  }
  switch (mode) {
    case 'ends': return line.tokens.filter(t => t.last === from);
    case 'follows': return line.tokens.filter(t => t.first === from + 1);
    case 'precedes': return line.tokens.filter(t => t.last === from - 1);
    default: return line.tokens.filter(t => t.first === from);
  }
}
