// @ts-check
/**
 * Character usage: how often each Unicode code point occurs in the diplomatic and normalized texts of a release, for
 * `charusage.html`.  No DOM access.  Convention for inlining (see scripts/build.js): imports are single-line.
 */

import { UNICODE_NAMES } from './unicode-names.js';
import { DSE_URN, dseKey } from './dse.js';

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
 * What a `page` parameter names: a codex (a collection of pages) or one page.
 * @typedef {Object} PageScope
 * @property {'codex' | 'page'} kind
 * @property {string} urn
 * @property {string} label   Label of the codex, or of the page.
 * @property {Set<string>} pages   The page URNs (one for a page).
 */

/**
 * Resolve the value of a `page` parameter against the codices of a release.
 * @param {{urn: string, label: string, pages: {urn: string, label: string}[]}[]} codexList  `codices(release)`.
 * @param {string | null} urn  A collection-level URN (`urn:cite2:hmt:msA.v1:`) or a page URN (`urn:cite2:hmt:msA.v1:12r`).
 * @returns {PageScope | null}  Null if it names neither a codex nor a page of the release.
 */
export function pageScope(codexList, urn) {
  const u = (urn ?? '').trim();
  if (!u) return null;
  const coll = u.endsWith(':') ? u : null;
  for (const c of codexList) {
    if (coll && c.urn === coll) return { kind: 'codex', urn: u, label: c.label, pages: new Set(c.pages.map(p => p.urn)) };
    const page = c.pages.find(p => p.urn === u);
    if (page) return { kind: 'page', urn: u, label: page.label, pages: new Set([page.urn]) };
  }
  return null;
}

/**
 * The passages the DSE records put on any of some pages, as DSE keys (version URN + reference).
 * @param {Record<string, string>[]} rows  Rows of the DSE relation set (`passage`, `surface`).
 * @param {Set<string>} pages
 * @returns {Set<string>}
 */
export function dseKeysOnPages(rows, pages) {
  /** @type {Set<string>} */
  const keys = new Set();
  for (const r of rows) {
    if (!pages.has((r.surface ?? '').trim())) continue;
    const k = dseKey(r.passage ?? '');
    if (k) keys.add(k);
  }
  return keys;
}

/**
 * Keep the passages of the texts that the DSE puts on the pages of a scope.
 * @param {{urn: string, text: string}[]} passages  `release.ctsData()`.
 * @param {import('./hmt-release.js').HmtRelease} release
 * @param {PageScope} scope
 */
export function passagesOnScope(passages, release, scope) {
  const rows = release.relationSets().find(r => r.urn === DSE_URN)?.rows ?? [];
  const keys = dseKeysOnPages(rows, scope.pages);
  return passages.filter(p => { const k = dseKey(p.urn); return k !== null && keys.has(k); });
}
