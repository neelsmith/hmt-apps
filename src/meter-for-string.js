// @ts-check
/**
 * Logic for `meterforstring.html`: a line of the *Iliad* shown as the template of a hexameter with the words that a string search
 * found written in at their metrical positions.  The template is `¯ ⏔ | ¯ ⏔ | ¯ ⏔ | ¯ ⏔ | ¯ ⏔ | ¯ ×`: in each foot a long first syllable
 * `¯` and a second slot `⏔` that is a long syllable or two short ones; the last foot has `¯ ×` (the last syllable is anceps).  Where
 * a word lies in a foot, the foot is drawn as the line scans there: the word's text takes the slots of its syllables, and any other
 * slot of the foot has the quantity of its syllable, `¯` long, `⏑` short, `×` anceps.  A foot that holds none of the words stays as
 * in the template.  Pure functions; no DOM access.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { lineSlots, slotLabel } from './metrical-slots.js';

/** The quantities as the display writes them. */
export const METER_MARKS = { '-': '\u00af', u: '\u23d1', x: '\u00d7' };
/** The second slot of a foot of the template: a long syllable or two short ones. */
export const FOOT_SLOT = '\u23d4';

/** The template of the line: the feet as they are before any word is written in. */
export const TEMPLATE_FEET = ['\u00af \u23d4', '\u00af \u23d4', '\u00af \u23d4', '\u00af \u23d4', '\u00af \u23d4', '\u00af \u00d7'];

/**
 * @typedef {Object} MeterPiece
 * @property {string} text   What is written.
 * @property {boolean} word  True for the text of a word, false for a quantity or a slot of the template.
 * @property {string} [token]  For a word, the ID of its token (a word that lies in several feet has a piece in each).
 */

/**
 * The plain text of the feet: the feet are separated by ` | `, except where a word goes on from one foot into the next: there the bar
 * is tight (`ἄ|ναξ`).
 * @param {MeterPiece[][]} feet
 */
export function feetText(feet) {
  let out = '';
  feet.forEach((pieces, f) => {
    if (f) out += feetJoint(feet[f - 1], pieces);
    out += pieces.map(x => x.text).join(' ');
  });
  return out;
}

/** What goes between two feet: ` | `, or a tight `|` where one word goes on from the one into the other. @param {MeterPiece[]} before @param {MeterPiece[]} after */
export function feetJoint(before, after) {
  const a = before[before.length - 1], b = after[0];
  return a && b && a.word && b.word && a.token === b.token ? '|' : ' | ';
}

/**
 * The template of a line with some of its words written in.
 * @param {string} text  The text of the line, as the release has it (the texts of the normalized edition have no quantity marks).
 * @param {{syllables: {text: string, foot: boolean, q: string}[]}} reading  A reading of the line (`recordReading`).
 * @param {{start: number, end: number}[]} matches  Stretches of `text`; every lexical token that one of them touches is written in.
 * @returns {{feet: MeterPiece[][], text: string, words: string[], label: string} | null}  The six feet, each a list of pieces, and the plain text of the display (feet
 *   separated by ` | `); the words written in, in order; `label` the metrical range of the words (`4.2–6.2`, from `slotLabel`; "" if there is none).  Null if the reading is not of this text, or is not of six feet.
 */
export function meterForMatches(text, reading, matches) {
  const l = lineSlots(text, reading);
  if (!l) return null;
  const footsOf = l.slots.map(s => s.foot);
  if (Math.max(0, ...footsOf) !== 6) return null;
  const picked = l.tokens.filter(t => t.type === 'lexical' && matches.some(m => t.start < m.end && t.end > m.start));
  /** What goes at a slot: the word text for the first slot of a word in a foot (a piece), '' for its other slots there. @type {Map<number, {text: string, token: string}>} */
  const written = new Map();
  /** @type {Set<number>} */ const covered = new Set();
  for (const t of picked) {
    const indexes = l.positions.get(t.id)?.indexes ?? [];
    if (!indexes.length) continue;
    // the text of the word, cut where a foot begins inside it
    const cuts = (l.breaks.get(t.id) ?? []).filter(c => c > 0);
    const chunks = [];
    let from = 0;
    for (const c of cuts) { chunks.push(t.text.slice(from, c)); from = c; }
    chunks.push(t.text.slice(from));
    let foot = -1, k = -1;
    for (const i of indexes) {
      covered.add(i);
      if (l.slots[i].foot !== foot) {
        foot = l.slots[i].foot;
        k++;
        written.set(i, { text: chunks[Math.min(k, chunks.length - 1)], token: t.id });     // the first slot of the word in this foot
      } else written.set(i, { text: '', token: t.id });
    }
  }
  /** @type {MeterPiece[][]} */ const feet = [];
  for (let f = 1; f <= 6; f++) {
    const idx = l.slots.map((s, i) => (s.foot === f ? i : -1)).filter(i => i >= 0);
    if (!idx.some(i => covered.has(i))) { feet.push(TEMPLATE_FEET[f - 1].split(' ').map(text => ({ text, word: false }))); continue; }
    /** @type {MeterPiece[]} */ const pieces = [];
    for (const i of idx) {
      if (!covered.has(i)) pieces.push({ text: /** @type {Record<string, string>} */ (METER_MARKS)[l.slots[i].q] ?? '?', word: false });
      else if (written.get(i)?.text) pieces.push({ text: /** @type {any} */ (written.get(i)).text, word: true, token: /** @type {any} */ (written.get(i)).token });
    }
    feet.push(pieces);
  }
  return { feet, text: feetText(feet), words: picked.map(t => t.text), label: slotLabel(l.slots, [...covered].sort((x, y) => x - y)) };
}

/**
 * The syllables (indexes into the reading's syllables) that the words touched by the matches lie in, for marking them in the scanned line.
 * @param {string} text  As for `meterForMatches`.
 * @param {{syllables: {text: string, foot: boolean, q: string}[]}} reading
 * @param {{start: number, end: number}[]} matches
 * @returns {Set<number> | null}  Null if the reading is not of this text.
 */
export function matchedSyllables(text, reading, matches) {
  const l = lineSlots(text, reading);
  if (!l) return null;
  /** @type {Set<number>} */ const out = new Set();
  for (const t of l.tokens) {
    if (t.type !== 'lexical' || !matches.some(m => t.start < m.end && t.end > m.start)) continue;
    for (const i of l.positions.get(t.id)?.indexes ?? []) out.add(i);
  }
  return out;
}
