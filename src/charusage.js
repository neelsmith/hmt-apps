// @ts-check
/**
 * Character usage: how often each Unicode code point occurs in the diplomatic and normalized texts of a release, for
 * `charusage.html`.  No DOM access.  Convention for inlining (see scripts/build.js): imports are single-line.
 */

import { UNICODE_NAMES } from './unicode-names.js';
import { VALID_RANGES } from './valid-chars.js';
import { UNICODE_BLOCKS } from './unicode-blocks.js';
import { textScope } from './scope.js';
import { dseKey } from './dse.js';

/** The kinds of text counted. */
export const CU_KINDS = /** @type {const} */ (['diplomatic', 'normalized']);

/**
 * Code points of the diplomatic and normalized texts of a release.
 * @typedef {Object} CharCounts
 * @property {Map<number, number>} diplomatic   Code point -> occurrences in the diplomatic texts.
 * @property {Map<number, number>} normalized   Code point -> occurrences in the normalized texts.
 * @property {{diplomatic: number, normalized: number}} passages   Passages counted, by kind.
 * @property {{diplomatic: number, normalized: number}} texts      Texts (versions) counted, by kind.
 */

/**
 * Count the code points of every passage of every diplomatic and normalized text (Iliad, scholia and anything else
 * the release has an exemplar of).  A text is an exemplar whose name is `diplomatic` or `normalized`.  Text is counted
 * as it is in the release: nothing is normalized, trimmed or folded, so spaces and any Markdown marks count too.
 * @param {{urn: string, text: string}[]} passages  `release.ctsData()`.
 * @returns {CharCounts}
 */
export function countCodePoints(passages) {
  /** @type {CharCounts} */
  const out = {
    diplomatic: new Map(), normalized: new Map(),
    passages: { diplomatic: 0, normalized: 0 }, texts: { diplomatic: 0, normalized: 0 },
  };
  /** @type {{diplomatic: Set<string>, normalized: Set<string>}} */
  const seen = { diplomatic: new Set(), normalized: new Set() };
  for (const p of passages) {
    const work = p.urn.split(':')[3] ?? '';
    const m = /\.(diplomatic|normalized)$/.exec(work);
    if (!m) continue;
    const kind = /** @type {'diplomatic' | 'normalized'} */ (m[1]);
    out.passages[kind]++;
    seen[kind].add(work);
    const counts = out[kind];
    for (const ch of p.text) {
      const cp = /** @type {number} */ (ch.codePointAt(0));
      counts.set(cp, (counts.get(cp) ?? 0) + 1);
    }
  }
  out.texts.diplomatic = seen.diplomatic.size;
  out.texts.normalized = seen.normalized.size;
  return out;
}

/**
 * The rows of the table for a choice of texts.
 * @param {CharCounts} counts
 * @param {'diplomatic' | 'normalized' | 'both'} kind  `both` adds the two together.
 * @returns {{cp: number, count: number}[]}
 */
export function usageRows(counts, kind) {
  /** @type {Map<number, number>} */
  const sum = new Map();
  for (const k of CU_KINDS) {
    if (kind !== 'both' && kind !== k) continue;
    for (const [cp, n] of counts[k]) sum.set(cp, (sum.get(cp) ?? 0) + n);
  }
  return [...sum].map(([cp, count]) => ({ cp, count }));
}

/**
 * Sort rows, in a new array: by code point number or by count; ties in count are broken by code point number, so the
 * order is always the same.
 * @param {{cp: number, count: number}[]} rows
 * @param {'code' | 'count'} by
 * @param {'asc' | 'desc'} order
 */
export function sortUsage(rows, by, order) {
  const sign = order === 'desc' ? -1 : 1;
  return [...rows].sort((a, b) => by === 'count' ? sign * (a.count - b.count) || a.cp - b.cp : sign * (a.cp - b.cp));
}

/** `U+03B1`: a code point number in the usual notation (at least four hex digits, capitals). @param {number} cp */
export function formatCodePoint(cp) {
  return 'U+' + cp.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * How to show a code point in a table.  Combining marks are put on a dotted circle, spaces, control and other
 * invisible characters are shown by a visible stand-in, so that no row looks empty.
 * @param {number} cp
 * @returns {{text: string, plain: boolean}}  `plain` is false for a stand-in (not the character itself).
 */
export function displayOf(cp) {
  const ch = String.fromCodePoint(cp);
  if (cp < 0x20) return { text: String.fromCodePoint(0x2400 + cp), plain: false };
  if (cp === 0x7f) return { text: '␡', plain: false };
  if (/^\p{Zs}$/u.test(ch)) return { text: '␣', plain: false };
  if (/^\p{M}$/u.test(ch)) return { text: '◌' + ch, plain: true };
  if (/^[\p{Z}\p{C}]$/u.test(ch)) return { text: '∅', plain: false };
  return { text: ch, plain: true };
}

/**
 * The Unicode block a code point belongs to (`Greek Extended`), from the table in `unicode-blocks.js`.
 * @param {number} cp
 * @returns {string}  Empty if the code point is in no block of the table (unassigned ranges between blocks, or a later Unicode version).
 */
export function unicodeBlock(cp) {
  let lo = 0, hi = UNICODE_BLOCKS.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const [first, last, name] = UNICODE_BLOCKS[mid];
    if (cp < first) hi = mid - 1; else if (cp > last) lo = mid + 1; else return name;
  }
  return '';
}

/**
 * Is a code point one of those valid in the HMT Greek texts (`valid-chars.js`)?
 * @param {number} cp
 */
export function isValidChar(cp) {
  let lo = 0, hi = VALID_RANGES.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const [first, last] = VALID_RANGES[mid];
    if (cp < first) hi = mid - 1; else if (cp > last) lo = mid + 1; else return true;
  }
  return false;
}

/**
 * The rows whose code point is not valid, and their number of occurrences.
 * @param {{cp: number, count: number}[]} rows
 * @returns {{rows: {cp: number, count: number}[], occurrences: number}}
 */
export function invalidRows(rows) {
  const bad = rows.filter(r => !isValidChar(r.cp));
  return { rows: bad, occurrences: bad.reduce((s, r) => s + r.count, 0) };
}

/** Total occurrences in rows. @param {{count: number}[]} rows */
export function totalCount(rows) {
  return rows.reduce((n, r) => n + r.count, 0);
}

/**
 * A passage in which a character occurs.
 * @typedef {Object} CharPassage
 * @property {string} urn         Passage URN of the exemplar (`….diplomatic:1.1`).
 * @property {string} version     Version-level URN (`urn:cts:greekLit:tlg0012.tlg001.msA:`), for the catalog.
 * @property {string} ref         Passage reference (`1.1`).
 * @property {'diplomatic' | 'normalized'} kind
 * @property {string} text
 * @property {number} count       Occurrences of the character in the passage.
 */

/**
 * The passages (of the diplomatic and normalized texts chosen) in which a code point occurs, in the order of the release.
 * @param {{urn: string, text: string}[]} passages  `release.ctsData()`.
 * @param {number} cp
 * @param {'diplomatic' | 'normalized' | 'both'} kind
 * @returns {CharPassage[]}
 */
export function passagesWith(passages, cp, kind) {
  const ch = String.fromCodePoint(cp);
  /** @type {CharPassage[]} */
  const out = [];
  for (const p of passages) {
    if (!p.text.includes(ch)) continue;
    const m = /^(urn:cts:[^:]+:)([^:]+)\.(diplomatic|normalized):(.*)$/.exec(p.urn);
    if (!m) continue;
    const k = /** @type {'diplomatic' | 'normalized'} */ (m[3]);
    if (kind !== 'both' && kind !== k) continue;
    out.push({ urn: p.urn, version: m[1] + m[2] + ':', ref: m[4], kind: k, text: p.text, count: p.text.split(ch).length - 1 });
  }
  return out;
}

/**
 * A text with the occurrences of a code point marked, for a tooltip.  A long text is cut to about `max` characters
 * around the first occurrence, with `…` at the cut ends.
 * @param {string} text
 * @param {number} cp
 * @param {number} [max]
 * @returns {{text: string, hit: boolean}[]}  Consecutive pieces; `hit` pieces are the character itself.
 */
export function highlightParts(text, cp, max = 400) {
  const ch = String.fromCodePoint(cp);
  let from = 0, to = text.length;
  if (text.length > max) {
    const i = Math.max(0, text.indexOf(ch));
    from = Math.max(0, i - Math.floor(max / 2));
    to = Math.min(text.length, from + max);
    from = Math.max(0, to - max);
  }
  const body = text.slice(from, to).split(ch);
  /** @type {{text: string, hit: boolean}[]} */
  const parts = [];
  if (from > 0) parts.push({ text: '…', hit: false });
  body.forEach((s, i) => {
    if (i) parts.push({ text: ch, hit: true });
    if (s) parts.push({ text: s, hit: false });
  });
  if (to < text.length) parts.push({ text: '…', hit: false });
  return parts;
}

/**
 * Read a character given in an address: `U+03BD`, `03bd` or the character itself.
 * @param {string | null} s
 * @returns {number | null}  The code point, or null if it is not one.
 */
export function parseCodePoint(s) {
  if (!s) return null;
  const m = /^(?:U\+)?([0-9a-f]{2,6})$/i.exec(s.trim());
  if (m) { const cp = parseInt(m[1], 16); return cp <= 0x10ffff ? cp : null; }
  return [...s].length === 1 ? /** @type {number} */ (s.codePointAt(0)) : null;
}

/**
 * The name of a code point in the Unicode specification (`GREEK SMALL LETTER NU`), from the table in `unicode-names.js`,
 * which has the characters of the release texts; control characters are `<control>`.
 * @param {number} cp
 * @returns {string}  Empty if the table does not have the character.
 */
export function unicodeName(cp) {
  return Object.hasOwn(UNICODE_NAMES, cp) ? UNICODE_NAMES[cp] : '';
}

/**
 * The pages that the DSE indexes a text to.
 * @typedef {Object} TextPages
 * @property {string} urn
 * @property {Set<string>} pages        Surfaces of the DSE records that name the text.
 * @property {'diplomatic' | 'normalized' | null} exemplar   The exemplar the URN names, if it names one.
 * @property {number} records           DSE records that matched.
 */

/**
 * Resolve the value of a `text` parameter against the DSE records: the pages the DSE puts the text on.  The URN is read
 * as `textScope` (in `scope.js`) reads it: a work (every version of it), a version or an exemplar, with or without a
 * passage; a passage may be a book (`1`), a passage (`1.5`) or a range (`1.5-2.10`, `1-3`).  A URN that names `diplomatic`
 * or `normalized` is reported as `exemplar`, so that only that kind is counted.
 * @param {Record<string, string>[]} rows  Rows of the DSE relation set (`passage`, `surface`).
 * @param {string | null} urn
 * @returns {TextPages | null}  Null if the URN is not a CTS URN, or no DSE record matches it.
 */
export function textPages(rows, urn) {
  const scope = textScope(urn);
  if (!scope) return null;
  const ex = /^urn:cts:[^:]+:[^:]*\.(diplomatic|normalized):/.exec(scope.urn);
  /** @type {Set<string>} */
  const pages = new Set();
  let records = 0;
  for (const row of rows) {
    const surface = (row.surface ?? '').trim();
    const key = dseKey(row.passage ?? '');
    if (!surface || !key || !scope.has(key)) continue;
    pages.add(surface);
    records++;
  }
  return pages.size ? { urn: scope.urn, pages, exemplar: ex ? /** @type {'diplomatic' | 'normalized'} */ (ex[1]) : null, records } : null;
}
