// @ts-check
/**
 * Logic for `meterforlemma.html`: the tokens of a lemma that lie in the lines of one manuscript's *Iliad*, grouped under the written forms
 * of the lemma.  Pure functions; no DOM access.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { ctsVersionOf } from './hmt-release.js';
import { sectionOf } from './propernames.js';

/**
 * The indexes in `d.versions` (token-level version URNs) of the *Iliad* text of one manuscript.
 * @param {{versions: string[]}} d  Lemmatization data (`LemmaData`).
 * @param {string} version  Version URN of the manuscript's text, as passage keys have it (`urn:cts:greekLit:tlg0012.tlg001.msA:`).
 * @returns {Set<number>}
 */
export function iliadVersionIndexes(d, version) {
  const out = new Set();
  d.versions.forEach((v, i) => {
    const base = v.replace(/-tokens(?=:$)/, '');
    if (ctsVersionOf(base) === version && sectionOf(base + '1') === 'iliad') out.add(i);
  });
  return out;
}

/**
 * Indexes of the tokens of a lemma that are in the given versions, in the order of the data.
 * @param {{v: number[]}} e  A `LemmaEntry`.
 * @param {Set<number>} versionIx  From `iliadVersionIndexes`.
 * @returns {number[]}
 */
export function tokensInVersions(e, versionIx) {
  const out = [];
  e.v.forEach((v, i) => { if (versionIx.has(v)) out.push(i); });
  return out;
}

/**
 * The distinct written forms among some tokens of a lemma, most frequent first (then alphabetical), each with the indexes of its tokens.
 * @param {{t: string[]}} e  A `LemmaEntry`.
 * @param {number[]} indexes  Indexes of tokens of `e`.
 * @returns {{form: string, indexes: number[]}[]}
 */
export function formsOfTokens(e, indexes) {
  /** @type {Map<string, number[]>} */ const m = new Map();
  for (const i of indexes) {
    const list = m.get(e.t[i]);
    if (list) list.push(i); else m.set(e.t[i], [i]);
  }
  return [...m].map(([form, list]) => ({ form, indexes: list }))
    .sort((a, b) => b.indexes.length - a.indexes.length || (a.form < b.form ? -1 : a.form > b.form ? 1 : 0));
}

/**
 * `#q=…[&l=lemma][&f=form][&o=token URN]&m=manuscript`, the hash of `lemmatizedsearch.html` with the form and the manuscript added.
 * @param {{q: string, lemma?: string, form?: string, token?: string, ms?: string}} w
 */
export function formatMeterLemmaHash(w) {
  let h = `#q=${encodeURIComponent(w.q)}`;
  if (w.lemma) h += `&l=${encodeURIComponent(w.lemma)}`;
  if (w.form) h += `&f=${encodeURIComponent(w.form)}`;
  if (w.token) h += `&o=${encodeURIComponent(w.token.replace(/^urn:cts:/, ''))}`;
  if (w.ms) h += `&m=${encodeURIComponent(w.ms)}`;
  return h;
}

/** @param {string} hash @returns {{q: string, lemma: string, form: string, token: string, ms: string} | null} */
export function parseMeterLemmaHash(hash) {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const q = p.get('q');
  if (!q) return null;
  const o = p.get('o');
  return { q, lemma: p.get('l') ?? '', form: p.get('f') ?? '', token: o ? `urn:cts:${o}` : '', ms: p.get('m') ?? '' };
}
