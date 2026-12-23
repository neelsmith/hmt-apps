// @ts-check
/**
 * Consistency of the data models of a release with the collections that implement them.  For each model named in a `#!datamodels` block,
 * the collections (and relation sets) that implement it are compared: the properties documented for them in `#!citeproperties`
 * and the header lines of their `#!citedata` blocks.  Also found: collections that no `#!datamodels` row gives a model.
 * Pure functions; no DOM access.
 *
 * A `URN` in `#!citecollections` may name the property that holds the URNs of the objects (`urn:cite2:hmt:vaquires.v1.sheet:`) as well
 * as the collection (see `collectionOfRowUrn`); the data of such a collection has no `urn` column but one named for that property.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { collectionOfObject, collectionOfRowUrn } from './hmt-release.js';

/**
 * @typedef {Object} Finding
 * @property {string} kind     Short code of the kind of inconsistency, e.g. `header-undocumented`.
 * @property {string} subject  The collection or property it is about, or "" if it is about the model as a whole.
 * @property {string} message
 */

/**
 * @typedef {Object} Implementer
 * @property {string} urn           Collection URN (or relation set URN).
 * @property {'collection' | 'relation set' | 'undocumented'} kind
 * @property {string} description   From `#!citecollections` (or the label of the relation set); "" if none.
 * @property {string[]} properties  Names of the properties documented in `#!citeproperties`.
 * @property {string[][]} headers   The distinct header lines of its data (relation sets: the header of the table).
 */

/**
 * @typedef {Object} ModelCheck
 * @property {string} model
 * @property {Implementer[]} implementers
 * @property {Finding[]} findings
 */

/**
 * @typedef {Object} NoModel
 * @property {string} urn
 * @property {string} description
 * @property {string[]} where  Where the release mentions it: `citecollections`, `citeproperties`, `citedata`.
 */

/**
 * @typedef {Object} DataModelCheck
 * @property {ModelCheck[]} models   In the order of the first mention in `#!datamodels`.
 * @property {NoModel[]} noModel     Collections no `#!datamodels` row names.
 * @property {number} collections    Collections of the release.
 * @property {number} findings       Inconsistencies in all.
 */

/** @param {string[]} a @param {string[]} b */
const sameList = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** @param {string[]} names @param {number} max */
const listOf = (names, max = 6) => names.length > max ? `${names.slice(0, max).join(', ')}, and ${names.length - max} more` : names.join(', ');

/**
 * @param {import('./hmt-release.js').HmtRelease} release
 * @returns {DataModelCheck}
 */
export function checkDataModels(release) {
  /** Collections documented in `#!citecollections`: description, and the property that holds the object URNs if the `URN` names one. */
  /** @type {Map<string, {description: string, idProperty: string}>} */
  const documented = new Map();
  for (const c of release.collections()) {
    const k = collectionOfRowUrn(c.urn);
    documented.set(k.collection, { description: c.description, idProperty: k.property });
  }
  /** Properties by collection. @type {Map<string, {name: string, type: string}[]>} */
  const propsOf = new Map();
  for (const p of release.properties()) {
    const k = collectionOfRowUrn(p.urn);
    if (!k.property) continue;
    const list = propsOf.get(k.collection) ?? [];
    list.push({ name: k.property, type: p.type.trim() });
    propsOf.set(k.collection, list);
  }
  /** Distinct header lines by collection, from `#!citedata`: the column holding the object URNs is `urn`, or named for the property the collection's `URN` names. @type {Map<string, string[][]>} */
  const headersOf = new Map();
  for (const block of release.citeData()) {
    /** @type {Set<string>} */ const cols = new Set();
    for (const row of block.rows) {
      for (const field of block.header) {
        if (field.toLowerCase() !== 'urn' && ![...documented.values()].some(d => d.idProperty === field)) continue;
        const c = collectionOfObject(row[field] ?? '');
        if (c) cols.add(c);
      }
    }
    for (const c of cols) {
      const list = headersOf.get(c) ?? [];
      if (!list.some(h => sameList(h, block.header))) list.push(block.header);
      headersOf.set(c, list);
    }
  }
  const relSets = new Map(release.relationSets().map(r => [r.urn, r]));

  // every collection of the release, and where it is mentioned
  /** @type {Map<string, Set<string>>} */
  const mentions = new Map();
  /** @param {string} urn @param {string} where */
  const mention = (urn, where) => { const s = mentions.get(urn) ?? new Set(); s.add(where); mentions.set(urn, s); };
  for (const c of documented.keys()) mention(c, 'citecollections');
  for (const c of propsOf.keys()) mention(c, 'citeproperties');
  for (const c of headersOf.keys()) mention(c, 'citedata');

  /** @param {string} urn @returns {Implementer} */
  const implementerOf = urn => {
    const rs = relSets.get(urn);
    if (!documented.has(urn) && !propsOf.has(urn) && !headersOf.has(urn) && rs) {
      return { urn, kind: 'relation set', description: rs.label, properties: [], headers: [rs.header] };
    }
    if (!mentions.has(urn)) return { urn, kind: 'undocumented', description: '', properties: [], headers: [] };
    return {
      urn, kind: 'collection', description: documented.get(urn)?.description ?? '',
      properties: (propsOf.get(urn) ?? []).map(p => p.name), headers: headersOf.get(urn) ?? [],
    };
  };

  // the models, with the collections that implement each
  /** @type {Map<string, string[]>} */
  const implementersOf = new Map();
  /** @type {Set<string>} */ const withModel = new Set();
  /** @type {Map<string, Finding[]>} */
  const early = new Map();
  /** @type {Set<string>} */ const seenRows = new Set();
  for (const d of release.dataModels()) {
    const urn = collectionOfRowUrn(d.collection).collection;
    const key = `${urn}|${d.model}`;
    const list = implementersOf.get(d.model) ?? [];
    if (seenRows.has(key)) {
      early.set(d.model, [...(early.get(d.model) ?? []), { kind: 'duplicate-row', subject: urn, message: `${urn} is given this model by more than one row of the datamodels block` }]);
      continue;
    }
    seenRows.add(key);
    list.push(urn);
    implementersOf.set(d.model, list);
    withModel.add(urn);
  }

  /** @type {ModelCheck[]} */
  const models = [];
  let findingCount = 0;
  for (const [model, urns] of implementersOf) {
    const implementers = urns.map(implementerOf);
    /** @type {Finding[]} */
    const findings = [...(early.get(model) ?? [])];
    const cols = implementers.filter(i => i.kind === 'collection');
    for (const i of implementers) {
      if (i.kind === 'undocumented') findings.push({ kind: 'undocumented-collection', subject: i.urn, message: `${i.urn} is given this model, but is not a collection or relation set the release documents` });
    }
    for (const i of cols) {
      const docNames = new Set(i.properties);
      if (!i.headers.length) { findings.push({ kind: 'no-data', subject: i.urn, message: `${i.urn} has no data (no #!citedata block)` }); continue; }
      if (i.headers.length > 1) findings.push({ kind: 'multiple-headers', subject: i.urn, message: `${i.urn} has ${i.headers.length} different header lines in its data blocks: ${i.headers.map(h => h.join('|')).join('  /  ')}` });
      const inHeader = new Set(i.headers.flat());
      if (!docNames.size) { findings.push({ kind: 'no-properties', subject: i.urn, message: `${i.urn} has data but no properties documented in #!citeproperties` }); continue; }
      const undocumented = [...inHeader].filter(h => !docNames.has(h));
      if (undocumented.length) findings.push({ kind: 'header-undocumented', subject: i.urn, message: `${i.urn}: columns of the header not documented in #!citeproperties: ${listOf(undocumented)}` });
      const absent = [...docNames].filter(p => !inHeader.has(p));
      if (absent.length) findings.push({ kind: 'property-not-in-header', subject: i.urn, message: `${i.urn}: properties documented in #!citeproperties that are not columns of the header: ${listOf(absent)}` });
    }
    // across the collections of the model
    if (cols.length > 1) {
      const withProps = cols.filter(i => i.properties.length);
      const propNames = [...new Set(withProps.flatMap(i => i.properties))];
      for (const name of propNames) {
        const missing = withProps.filter(i => !i.properties.includes(name));
        if (missing.length) findings.push({ kind: 'property-differs', subject: name, message: `property “${name}” is documented for ${withProps.length - missing.length} of ${withProps.length} collections; not for ${listOf(missing.map(i => i.urn))}` });
        const types = new Map();
        for (const i of withProps) {
          const t = (propsOf.get(i.urn) ?? []).find(p => p.name === name)?.type;
          if (t !== undefined) types.set(t, [...(types.get(t) ?? []), i.urn]);
        }
        if (types.size > 1) findings.push({ kind: 'type-differs', subject: name, message: `property “${name}” has different types: ${[...types].map(([t, us]) => `${t || '(none)'} for ${listOf(us, 3)}`).join('; ')}` });
      }
      const withData = cols.filter(i => i.headers.length === 1);
      const colNames = [...new Set(withData.flatMap(i => i.headers[0]))];
      for (const name of colNames) {
        const missing = withData.filter(i => !i.headers[0].includes(name));
        if (missing.length) findings.push({ kind: 'column-differs', subject: name, message: `column “${name}” is in the header of ${withData.length - missing.length} of ${withData.length} collections; not in that of ${listOf(missing.map(i => i.urn))}` });
      }
      /** Collections that have the same columns in another order. @type {Map<string, Implementer[]>} */
      const bySet = new Map();
      for (const i of withData) { const k = [...i.headers[0]].sort().join('|'); bySet.set(k, [...(bySet.get(k) ?? []), i]); }
      for (const group of bySet.values()) {
        const orders = new Map();
        for (const i of group) { const k = i.headers[0].join('|'); orders.set(k, [...(orders.get(k) ?? []), i.urn]); }
        if (orders.size > 1) findings.push({ kind: 'order-differs', subject: '', message: `same columns, different order: ${[...orders].map(([h, us]) => `${h} (${listOf(us, 3)})`).join('  /  ')}` });
      }
    }
    // relation sets of the model
    const sets = implementers.filter(i => i.kind === 'relation set');
    if (sets.length > 1) {
      /** @type {Map<string, string[]>} */
      const byHeader = new Map();
      for (const i of sets) { const k = i.headers[0].join('|'); byHeader.set(k, [...(byHeader.get(k) ?? []), i.urn]); }
      if (byHeader.size > 1) findings.push({ kind: 'relation-header-differs', subject: '', message: `relation sets with different header lines: ${[...byHeader].map(([h, us]) => `${h} (${listOf(us, 3)})`).join('  /  ')}` });
    }
    findingCount += findings.length;
    models.push({ model, implementers, findings });
  }

  /** @type {NoModel[]} */
  const noModel = [];
  for (const [urn, where] of mentions) {
    if (!withModel.has(urn)) noModel.push({ urn, description: documented.get(urn)?.description ?? '', where: [...where] });
  }
  return { models, noModel, collections: mentions.size, findings: findingCount };
}
