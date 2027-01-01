// @ts-check
/**
 * Compare the text catalog of a release (`#!ctscatalog`) with the texts in its `#!ctsdata` blocks, and report discrepancies:
 *
 * 1. `missing`: cataloged texts that have no passage in the editions (those the catalog marks `online` false are told apart: no text is
 *    to be expected for them);
 * 2. `uncataloged`: texts with passages in `#!ctsdata` that the catalog does not list;
 * 3. `depth`: texts whose passages are cited to another depth than the catalog's citation scheme describes (`book,line` is two levels,
 *    `book,scholion,part` three), with the depths found and example passages.
 *
 * The catalog lists versions; the text data are in exemplars of them (`…msA.diplomatic`, `…msA.normalized`).  A text in `#!ctsdata`
 * is cataloged if the catalog has its version, or its exemplar (when the catalog lists exemplars).  Pure functions; no DOM access.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { ctsVersionOf } from './hmt-release.js';

/** Levels of a citation scheme (`book,scholion,part` is 3); 0 if it is empty. @param {string} scheme */
export function schemeDepth(scheme) {
  return scheme.split(',').map(s => s.trim()).filter(Boolean).length;
}

/** Levels of the reference of a passage (`1.10.lemma` is 3). @param {string} ref */
export function refDepth(ref) { return ref.split('.').length; }

/** How many example passages are kept for each depth. */
export const EXAMPLES = 5;

/**
 * @typedef {Object} CatalogEntry
 * @property {string} urn @property {string} citationScheme @property {string} groupName @property {string} workTitle
 * @property {string} versionLabel @property {string} exemplarLabel @property {string} online @property {string} language
 * @property {string} [selections]  Descriptions of further catalog lines for the same version (other selections of one source file), joined with "; ".
 */

/**
 * @typedef {Object} TextFound  A text (a work component: version or exemplar) in `#!ctsdata`.
 * @property {string} urn          Work-component URN, e.g. `urn:cts:greekLit:tlg0012.tlg001.msA.normalized:`.
 * @property {number} passages
 * @property {Map<number, {count: number, examples: string[]}>} depths  Passages by the depth of their reference.
 * @property {string[]} first      The first few references (whatever their depth), in release order.
 */

/**
 * @typedef {Object} OnlineEntry  A valid catalog entry marked online that has passages in the release.
 * @property {CatalogEntry} entry
 * @property {{urn: string, passages: number, examples: string[]}[]} texts  Its texts (the version's own and its exemplars') with passages, and their first references.
 * @property {number} passages      Total over its texts.
 */

/**
 * @typedef {Object} DepthFinding
 * @property {CatalogEntry} entry   The catalog entry.
 * @property {number} expected      Depth of its citation scheme.
 * @property {{urn: string, passages: number, depths: {depth: number, count: number, examples: string[]}[]}[]} texts  The texts of the entry that have passages at another depth, with every depth they have.
 */

/**
 * @typedef {Object} TextCatalogCheck
 * @property {number} entries       Catalog entries.
 * @property {number} texts         Texts (work components) with passages.
 * @property {number} passages
 * @property {{entry: CatalogEntry, online: boolean}[]} missing   Cataloged, no passage in the editions; in catalog order.
 * @property {TextFound[]} uncataloged   Texts with passages and no catalog entry, in the order of the release.
 * @property {DepthFinding[]} depth
 * @property {OnlineEntry[]} online  Valid entries (a URN; not marked `online` false) with at least one passage in the release; catalog order.
 * @property {string[]} warnings    Catalog lines that cannot be compared (no URN, a scheme that is empty).
 */

/**
 * @param {import('./hmt-release.js').HmtRelease} release
 * @returns {TextCatalogCheck}
 */
export function checkTextCatalog(release) {
  const catalog = /** @type {CatalogEntry[]} */ (/** @type {unknown} */ (release.ctsCatalog()));
  /** @type {Map<string, TextFound>} */ const found = new Map();
  let passages = 0;
  for (const p of release.ctsData()) {
    const m = /^(urn:cts:[^:]+:[^:]+:)(.*)$/.exec(p.urn);
    if (!m) continue;
    passages++;
    let t = found.get(m[1]);
    if (!t) { t = { urn: m[1], passages: 0, depths: new Map(), first: [] }; found.set(m[1], t); }
    t.passages++;
    if (t.first.length < EXAMPLES) t.first.push(m[2]);
    const d = refDepth(m[2]);
    let e = t.depths.get(d);
    if (!e) { e = { count: 0, examples: [] }; t.depths.set(d, e); }
    e.count++;
    if (e.examples.length < EXAMPLES) e.examples.push(m[2]);
  }
  /** The catalog entry of a text: the exemplar's own, else its version's. @param {string} work */
  // a catalog line with a passage (`…msA:9.387`) is taken to name its version
  const versionOfLine = (/** @type {string} */ u) => u.replace(/^(urn:cts:[^:]+:[^:]+:).+$/, '$1');
  const byUrn = new Map(catalog.map(c => [versionOfLine(c.urn), c]));
  const entryOf = (/** @type {string} */ work) => byUrn.get(work) ?? byUrn.get(ctsVersionOf(work) ?? '');

  /** @type {string[]} */ const warnings = [];
  const missing = [];
  /** @type {OnlineEntry[]} */ const online = [];
  const seenOnline = new Set();
  for (const c of catalog) {
    if (!c.urn) { warnings.push('A line of the catalog has no URN.'); continue; }
    const has = [...found.keys()].some(w => w === versionOfLine(c.urn) || ctsVersionOf(w) === versionOfLine(c.urn));
    const isOnline = c.online.trim().toLowerCase() !== 'false';
    if (!has) missing.push({ entry: c, online: isOnline });
    else if (isOnline && !seenOnline.has(versionOfLine(c.urn))) {
      seenOnline.add(versionOfLine(c.urn));
      const texts = [...found.values()].filter(t => t.urn === versionOfLine(c.urn) || ctsVersionOf(t.urn) === versionOfLine(c.urn))
        .map(t => ({ urn: t.urn, passages: t.passages, examples: t.first }));
      online.push({ entry: c, texts, passages: texts.reduce((a, t) => a + t.passages, 0) });
    }
  }
  const uncataloged = [...found.values()].filter(t => !entryOf(t.urn));

  /** @type {Map<string, DepthFinding>} */ const depth = new Map();
  for (const t of found.values()) {
    const entry = entryOf(t.urn);
    if (!entry) continue;
    const expected = schemeDepth(entry.citationScheme);
    if (!expected) { const w = `${entry.urn}: the citation scheme is empty, so the depth of its passages cannot be compared.`; if (!warnings.includes(w)) warnings.push(w); continue; }
    if (![...t.depths.keys()].some(d => d !== expected)) continue;
    let f = depth.get(entry.urn);
    if (!f) { f = { entry, expected, texts: [] }; depth.set(entry.urn, f); }
    f.texts.push({ urn: t.urn, passages: t.passages, depths: [...t.depths].sort((a, b) => a[0] - b[0]).map(([d, v]) => ({ depth: d, count: v.count, examples: v.examples })) });
  }
  return { entries: catalog.length, texts: found.size, passages, missing, uncataloged, depth: [...depth.values()], online, warnings };
}
