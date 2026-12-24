// @ts-check
/**
 * Summary of a release: the cataloged texts, the CITE collections and the CITE relation sets.  Pure functions; no DOM access.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line; top-level names must not collide with other sources.
 */
import { collectionOfObject, collectionOfProperty, collectionOfRowUrn } from './hmt-release.js';

/**
 * @typedef {Object} TextVersion
 * @property {string} urn
 * @property {string} scheme       Citation scheme.
 * @property {string} versionLabel
 * @property {string} exemplarLabel
 * @property {string} language
 * @property {boolean} online      The catalog's `online` value is `true`.
 * @property {number} passages     Passages in `#!ctsdata` blocks, in this version and any exemplars of it.
 * @property {{urn: string, passages: number}[]} exemplars  The texts in the data that are exemplars of this version (`…msA.diplomatic:` of `…msA:`), with their passages.
 */
/**
 * @typedef {Object} TextWork
 * @property {string} group    Group name.
 * @property {string} title    Work title.
 * @property {TextVersion[]} versions
 */
/**
 * @typedef {Object} CollectionSummary
 * @property {string} urn
 * @property {string} description
 * @property {string} license
 * @property {string} labellingProperty
 * @property {string[]} models
 * @property {{name: string, label: string, type: string, authorityList: string}[]} properties
 * @property {number} objects        Rows of `#!citedata` blocks that belong to it.
 * @property {boolean} documented    Listed in `#!citecollections` (otherwise only found in properties or data).
 */
/**
 * @typedef {Object} RelationSetSummary
 * @property {string} urn
 * @property {string} label
 * @property {string[]} header
 * @property {number} rows
 * @property {string[]} models
 * @property {string[][]} sample   The first few rows, as arrays of values in header order.
 */
/**
 * @typedef {Object} ReleaseSummary
 * @property {{name: string, urn: string, license: string}} library
 * @property {{works: TextWork[], versions: number, online: number, passages: number, noData: string[], noCatalog: {urn: string, passages: number}[]}} texts
 * @property {CollectionSummary[]} collections
 * @property {RelationSetSummary[]} relationSets
 */

/** Cataloged texts, with the number of passages each has in the release. @param {import('./hmt-release.js').HmtRelease} release */
export function summarizeTexts(release) {
  /** @type {Map<string, number>} */
  const counts = new Map();
  for (const p of release.ctsData()) {
    const m = /^(urn:cts:[^:]+:[^:]+:)/.exec(p.urn);
    if (m) counts.set(m[1], (counts.get(m[1]) ?? 0) + 1);
  }
  /** @type {Map<string, TextWork>} */
  const byWork = new Map();
  const cataloged = new Set();
  /** Keys of the data that belong to a catalog entry. @type {Set<string>} */
  const matched = new Set();
  let versions = 0, online = 0, passages = 0;
  for (const r of release.ctsCatalog()) {
    const urn = (r.urn ?? '').trim();
    if (!urn) continue;
    cataloged.add(urn);
    const key = `${r.groupName}\u0000${r.workTitle}`;
    let w = byWork.get(key);
    if (!w) { w = { group: r.groupName ?? '', title: r.workTitle ?? '', versions: [] }; byWork.set(key, w); }
    const isOnline = (r.online ?? '').trim().toLowerCase() === 'true';
    const own = urn.slice(0, -1);
    const keys = [...counts.keys()].filter(k => k === urn || k.startsWith(own + '.'));
    const exemplars = keys.filter(k => k !== urn).map(k => ({ urn: k, passages: counts.get(k) ?? 0 }));
    const n = keys.reduce((t, k) => t + (counts.get(k) ?? 0), 0);
    for (const k of keys) matched.add(k);
    w.versions.push({ urn, scheme: r.citationScheme ?? '', versionLabel: r.versionLabel ?? '', exemplarLabel: r.exemplarLabel ?? '', language: r.language ?? '', online: isOnline, passages: n, exemplars });
    versions++; passages += n; if (isOnline) online++;
  }
  return {
    works: [...byWork.values()],
    versions, online, passages,
    noData: [...cataloged].filter(u => ![...matched].some(k => k === u || k.startsWith(u.slice(0, -1) + '.'))),
    noCatalog: [...counts].filter(([u]) => !matched.has(u)).map(([urn, passages]) => ({ urn, passages })),
  };
}

/** CITE collections: documented ones, then any found only in properties or data.  @param {import('./hmt-release.js').HmtRelease} release @returns {CollectionSummary[]} */
export function summarizeCollections(release) {
  /** @type {Map<string, CollectionSummary>} */
  const map = new Map();
  /** @param {string} urn @param {boolean} documented */
  const get = (urn, documented) => {
    let c = map.get(urn);
    if (!c) { c = { urn, description: '', license: '', labellingProperty: '', models: [], properties: [], objects: 0, documented }; map.set(urn, c); }
    return c;
  };
  for (const c of release.collections()) {
    // the URN of a row may name the property that holds the object URNs (`urn:cite2:hmt:vaquires.v1.sheet:`)
    const urn = collectionOfRowUrn(c.urn).collection;
    const s = get(urn, true);
    s.documented = true;
    Object.assign(s, { description: c.description, license: c.license, labellingProperty: c.labellingProperty });
  }
  for (const p of release.properties()) {
    const urn = collectionOfProperty(p.urn.trim());
    if (!urn) continue;
    get(urn, false).properties.push({ name: collectionOfRowUrn(p.urn).property, label: p.label, type: p.type, authorityList: p.authorityList });
  }
  for (const b of release.citeData()) {
    if (!b.urnColumn) continue;
    for (const r of b.rows) {
      const c = collectionOfObject((r[b.urnColumn] ?? '').trim());
      if (c) get(c, false).objects++;
    }
  }
  for (const m of release.dataModels()) {
    const c = map.get(m.collection.trim());
    if (c && !c.models.includes(m.model)) c.models.push(m.model);
  }
  return [...map.values()];
}

/** @param {import('./hmt-release.js').HmtRelease} release @param {number} [sample] @returns {RelationSetSummary[]} */
export function summarizeRelationSets(release, sample = 3) {
  return release.relationSets().map(r => ({
    urn: r.urn, label: r.label, header: r.header, rows: r.rows.length,
    models: release.dataModels().filter(m => m.collection.trim() === r.urn).map(m => m.model),
    sample: r.rows.slice(0, sample).map(row => r.header.map(h => row[h] ?? '')),
  }));
}

/** @param {import('./hmt-release.js').HmtRelease} release @returns {ReleaseSummary} */
export function summarizeRelease(release) {
  const lib = release.library;
  return {
    library: { name: lib.name ?? '', urn: lib.urn ?? '', license: lib.license ?? '' },
    texts: summarizeTexts(release),
    collections: summarizeCollections(release),
    relationSets: summarizeRelationSets(release),
  };
}
