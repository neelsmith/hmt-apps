// @ts-check
/**
 * Logic for the quire app: the manuscripts of a release that have a quire analysis, and the quires of each.  A quire analysis
 * is a collection following the quire model (`urn:cite2:hmt:quiremodel.v1:`).  Its objects are the sheets of the manuscript, with
 * object IDs of the form `{QUIRE}.{SHEET}`: `urn:cite2:hmt:vaquires.v1:3.4` is the fourth sheet of quire 3.
 * Pure functions; no DOM access.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { collectionOfObject, collectionOfRowUrn } from './hmt-release.js';
import { codices } from './codices.js';
import { passageKind } from './dse.js';

/** Data model of quire analyses. */
export const QUIRE_MODEL = 'urn:cite2:hmt:quiremodel.v1:';

/**
 * Split the object ID of a sheet.  The quire is the part before the first period, the sheet the rest.
 * @param {string} id  e.g. `3.4`
 * @returns {{quire: string, sheet: string} | null}  Null if the ID is not of the form `{QUIRE}.{SHEET}`.
 */
export function splitSheetId(id) {
  const m = /^([^.]+)\.(.+)$/.exec(id.trim());
  return m ? { quire: m[1], sheet: m[2] } : null;
}

/**
 * @typedef {Object} Sheet
 * @property {string} urn    Object URN, e.g. `urn:cite2:hmt:vaquires.v1:3.4`.
 * @property {string} id     Object ID, e.g. `3.4`.
 * @property {string} quire  Quire ID, e.g. `3`.
 * @property {string} sheet  Sheet ID within the quire, e.g. `4`.
 * @property {string} type   The type of sheet (`gathertype`), e.g. `bifolio`; "" if the data has none.
 * @property {{extrecto: string, intverso: string, intrecto: string, extverso: string}} pages  URNs of the four pages of the sheet (exterior recto, interior verso, interior recto, exterior verso); "" where the data has none.
 */

/**
 * @typedef {Object} Quire
 * @property {string} id         Quire ID, e.g. `3`.
 * @property {string} label      `Quire 3`.
 * @property {Sheet[]} sheets    In the order of the analysis.
 */

/**
 * @typedef {Object} QuireAnalysis
 * @property {string} urn          Collection URN, e.g. `urn:cite2:hmt:vaquires.v1:`.
 * @property {string} description  Description of the collection, e.g. `Quire analysis of Venetus A`.
 * @property {string} manuscript   Label of the codex the sheets are made of the pages of, or the description if there is none.
 * @property {Quire[]} quires      In the order of the analysis.
 * @property {number} sheets       Sheets in all.
 * @property {string[]} problems   Sheets whose ID is not of the form `{QUIRE}.{SHEET}`; they are left out.
 */

/**
 * Do two model URNs name the same model?  The model URN of a collection is a collection-level URN; a missing final colon is forgiven.
 * @param {string} a @param {string} b
 */
const sameModel = (a, b) => a.trim().replace(/:$/, '') === b.replace(/:$/, '');

/**
 * Every collection documented as following the quire model, with its quires, ordered by the label of the manuscript.  The quires
 * and their sheets are in the order of the `sequence` property if the data has one, else of the data.
 * @param {import('./hmt-release.js').HmtRelease} release
 * @returns {QuireAnalysis[]}
 */
export function quireAnalyses(release) {
  const wanted = new Set(release.dataModels().filter(m => sameModel(m.model, QUIRE_MODEL)).map(m => collectionOfRowUrn(m.collection).collection));
  if (!wanted.size) return [];
  /** The description of each collection and the property that holds its object URNs, if its `URN` names one. */
  const info = new Map();
  for (const c of release.collections()) { const k = collectionOfRowUrn(c.urn); info.set(k.collection, { description: c.description, property: k.property }); }
  const codexOf = new Map();
  for (const c of codices(release)) for (const p of c.pages) codexOf.set(p.urn, c.label);

  /** @type {Map<string, {sheets: (Sheet & {seq: number})[], codex: string, problems: string[]}>} */
  const found = new Map();
  for (const urn of wanted) found.set(urn, { sheets: [], codex: '', problems: [] });
  for (const block of release.citeData()) {
    // the URN of a sheet is in the column of the property the collection's `URN` names (`sheet`), else in `urn` or `sheet`
    for (const row of block.rows) {
      let urn = '';
      for (const c of found.keys()) {
        const field = block.header.find(h => h === info.get(c)?.property) ?? block.header.find(h => h.toLowerCase() === 'urn') ?? block.header.find(h => h.toLowerCase() === 'sheet');
        const v = field ? (row[field] ?? '').trim() : '';
        if (collectionOfObject(v) === c) { urn = v; break; }
      }
      if (!urn) continue;
      const entry = found.get(collectionOfObject(urn) ?? '');
      if (!entry) continue;
      const id = urn.slice(urn.lastIndexOf(':') + 1);
      const parts = splitSheetId(id);
      if (!parts) { entry.problems.push(urn); continue; }
      const seq = parseFloat(row.sequence ?? '');
      entry.sheets.push({ urn, id, ...parts, type: (row.gathertype ?? '').trim(), pages: Object.fromEntries(['extrecto', 'intverso', 'intrecto', 'extverso'].map(k => [k, (row[k] ?? '').trim()])), seq: Number.isFinite(seq) ? seq : entry.sheets.length });
      if (!entry.codex) for (const v of Object.values(row)) if (codexOf.has(v.trim())) { entry.codex = codexOf.get(v.trim()); break; }
    }
  }

  /** @type {QuireAnalysis[]} */
  const out = [];
  for (const [urn, e] of found) {
    e.sheets.sort((a, b) => a.seq - b.seq);       // stable: ties keep the order of the data
    /** @type {Map<string, Quire>} */
    const byQuire = new Map();
    for (const { seq, ...sheet } of e.sheets) {
      let q = byQuire.get(sheet.quire);
      if (!q) { q = { id: sheet.quire, label: `Quire ${sheet.quire}`, sheets: [] }; byQuire.set(sheet.quire, q); }
      q.sheets.push(sheet);
    }
    const description = info.get(urn)?.description || urn;
    out.push({ urn, description, manuscript: e.codex || description, quires: [...byQuire.values()], sheets: e.sheets.length, problems: e.problems });
  }
  return out.sort((a, b) => a.manuscript.localeCompare(b.manuscript, 'en'));
}

/**
 * The range of *Iliad* lines indexed on a page: the first to the last line of the poem among the DSE regions of the page that
 * are of the *Iliad*.  Both ends are written book.line: `1.5–1.38`, `1.600–2.40`; `1.5` for one line; "" if the page has no *Iliad* lines.
 * @param {{passage: string}[]} regions  DSE regions of the page.
 * @returns {string}
 */
export function iliadRange(regions) {
  /** @type {{book: number, line: number}[]} */
  const lines = [];
  for (const r of regions) {
    if (passageKind(r.passage) !== 'iliad') continue;
    const m = /^(\d+)\.(\d+)(?![\d])/.exec(r.passage.slice(r.passage.lastIndexOf(':') + 1));
    if (m) lines.push({ book: +m[1], line: +m[2] });
  }
  if (!lines.length) return '';
  lines.sort((a, b) => a.book - b.book || a.line - b.line);
  const a = lines[0], z = lines[lines.length - 1];
  if (a.book === z.book && a.line === z.line) return `${a.book}.${a.line}`;
  return `${a.book}.${a.line}–${z.book}.${z.line}`;
}
