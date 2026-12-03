// @ts-check
/**
 * Scope of an app to part of a release, from the `page` and `text` address parameters: the passages the DSE puts on
 * a page or codex, and the passages of a text, book or passage.  No DOM access.  Convention for inlining (see
 * scripts/build.js): imports are single-line.
 */

import { DSE_URN, dseKey } from './dse.js';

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

/**
 * What a `text` parameter names.
 * @typedef {Object} TextScope
 * @property {string} urn
 * @property {(key: string) => boolean} has   Whether a passage key (version URN + reference, see `dseKey`) is in the scope.
 */

/** Numbers of a dotted reference (`1.5` is [1, 5]); a part that is not a number ends it. @param {string} ref */
function refNumbers(ref) {
  /** @type {number[]} */
  const out = [];
  for (const part of ref.split('.')) { if (!/^\d+$/.test(part)) break; out.push(Number(part)); }
  return out;
}

/** Compare a reference with a bound, on as many numbers as the bound has (a missing number is 0). @param {number[]} r @param {number[]} bound */
function cmpRef(r, bound) {
  for (let i = 0; i < bound.length; i++) {
    const d = (r[i] ?? 0) - bound[i];
    if (d) return d;
  }
  return 0;
}

/**
 * Resolve the value of a `text` parameter: a CTS URN naming a group, a work, a version (`urn:cts:greekLit:tlg0012.tlg001.msA:`),
 * a book (`…msA:1`), a passage (`…msA:1.5`; a scholion's `.lemma` and `.comment` belong to it) or a range of passages (`…msA:1.5-1.8`).
 * A URN of an exemplar (`….msA.diplomatic:`) names its version.  A work given without a version names all its versions.
 * @param {string | null} urn
 * @returns {TextScope | null}  Null if the value is not a CTS URN.
 */
export function textScope(urn) {
  const u = (urn ?? '').trim();
  const m = /^(urn:cts:[^:]+:)([^:]*):(.*)$/.exec(u);
  if (!m || !m[2]) return null;
  const ns = m[1];
  const comps = m[2].split('.');
  const ref = m[3];
  const exemplar = comps.length > 3 ? comps.slice(0, 3) : comps;
  const range = /^([^-]+)-([^-]+)$/.exec(ref);
  const lo = range ? refNumbers(range[1]) : [];
  const hi = range ? refNumbers(range[2]) : [];
  return {
    urn: u,
    has(key) {
      const k = /^(urn:cts:[^:]+:)([^:]+):(.*)$/.exec(key);
      if (!k || k[1] !== ns) return false;
      const have = k[2].split('.');
      if (exemplar.some((c, i) => have[i] !== c)) return false;
      const r = k[3];
      if (!ref) return true;
      if (range) { const n = refNumbers(r); return n.length > 0 && cmpRef(n, lo) >= 0 && cmpRef(n, hi) <= 0; }
      return r === ref || r.startsWith(ref + '.');
    },
  };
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
 * as `textScope` reads it: a work (every version of it), a version or an exemplar, with or without a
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
