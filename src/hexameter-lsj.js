// @ts-check
/**
 * `hexameterpluslsj.html`: scan a line as `scanLineDisplay` does, and if it has more than one reading, try to narrow them with the vowel
 * lengths that headwords of the LSJ lexicon mark (see `lsj-length.js`).  The length of each open vowel (α, ι, υ) is looked up; the hints
 * are tried one after another, and a hint is kept only if it removes some readings and leaves at least one (so a wrong hint cannot take a
 * scansion away: the rules' own readings stay if no hint fits).
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { Hexameter, scanLineDisplay } from './hexameter.js';
import { lengthHint } from './lsj-length.js';

/**
 * @typedef {ReturnType<typeof scanLineDisplay> & {before: number, used: {word: string, vowel: string, sign: '+' | '-', key: string}[], skipped: {word: string, vowel: string, sign: '+' | '-', key: string}[]}} LsjScan
 * `before` is the number of readings the rules give; `used` the hints that narrowed them, in the order tried; `skipped` the hints that
 * would have left no reading.
 */

/** A signature of the readings of a scansion, to tell whether a hint changed them. @param {{readings: {syllables: {q: string}[]}[]}} r */
const signature = r => r.readings.map(x => x.syllables.map(s => s.q).join('')).sort().join('|');

/**
 * @param {string} line
 * @param {import('./lsj-length.js').LengthIndex | null} index  The marked headwords; null if they are not loaded (the rules' scansion only).
 * @returns {LsjScan}
 */
export function scanWithLsj(line, index) {
  const base = scanLineDisplay(line);
  /** @type {LsjScan} */ const out = { ...base, before: base.readings.length, used: [], skipped: [] };
  if (!index || base.readings.length < 2) return out;
  const sites = Hexameter.sites(base.text);
  /** @type {Record<number, '+' | '-'>} */ let hints = {};
  let cur = base;
  for (const s of sites) {
    const h = lengthHint(index, s.word, s.offset);
    if (!h) continue;
    const trial = scanLineDisplay(line, { hints: { ...hints, [s.cluster]: h.sign } });
    const item = { word: s.word, vowel: s.vowel, sign: h.sign, key: h.key };
    if (!trial.readings.length) { out.skipped.push(item); continue; }
    if (signature(trial) === signature(cur)) continue;        // it says nothing the rules did not
    hints = { ...hints, [s.cluster]: h.sign };
    cur = trial;
    out.used.push(item);
    if (cur.readings.length === 1) break;
  }
  return Object.assign(out, { text: cur.text, status: cur.status, readings: cur.readings });
}
