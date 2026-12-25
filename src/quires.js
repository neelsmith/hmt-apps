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
 * @property {string} codex        Collection URN of that codex (`urn:cite2:hmt:msA.v1:`); "" if the pages are not in a codex of the release.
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
  const codexUrnOf = new Map();
  for (const c of codices(release)) for (const p of c.pages) { codexOf.set(p.urn, c.label); codexUrnOf.set(p.urn, c.urn); }

  /** @type {Map<string, {sheets: (Sheet & {seq: number})[], codex: string, codexUrn: string, problems: string[]}>} */
  const found = new Map();
  for (const urn of wanted) found.set(urn, { sheets: [], codex: '', codexUrn: '', problems: [] });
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
      if (!entry.codex) for (const v of Object.values(row)) if (codexOf.has(v.trim())) { entry.codex = codexOf.get(v.trim()); entry.codexUrn = codexUrnOf.get(v.trim()) ?? ''; break; }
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
    out.push({ urn, description, manuscript: e.codex || description, codex: e.codexUrn, quires: [...byQuire.values()], sheets: e.sheets.length, problems: e.problems });
  }
  return out.sort((a, b) => a.manuscript.localeCompare(b.manuscript, 'en'));
}

/**
 * The first and last *Iliad* line among DSE regions that are of the *Iliad*, in the order of the poem.
 * @param {{passage: string}[]} regions
 * @returns {{version: string, first: {book: number, line: number}, last: {book: number, line: number}} | null}  `version` is the version URN of the first region found; null if there is no *Iliad* line.
 */
function iliadSpan(regions) {
  /** @type {{book: number, line: number}[]} */
  const lines = [];
  let version = '';
  for (const r of regions) {
    if (passageKind(r.passage) !== 'iliad') continue;
    const at = r.passage.lastIndexOf(':');
    const m = /^(\d+)\.(\d+)(?![\d])/.exec(r.passage.slice(at + 1));
    if (!m) continue;
    if (!version) version = r.passage.slice(0, at + 1);
    lines.push({ book: +m[1], line: +m[2] });
  }
  if (!lines.length) return null;
  lines.sort((a, b) => a.book - b.book || a.line - b.line);
  return { version, first: lines[0], last: lines[lines.length - 1] };
}

/**
 * The range of *Iliad* lines indexed on a page: the first to the last line of the poem among the DSE regions of the page that
 * are of the *Iliad*.  Both ends are written book.line: `1.5–1.38`, `1.600–2.40`; `1.5` for one line; "" if the page has no *Iliad* lines.
 * @param {{passage: string}[]} regions  DSE regions of the page.
 * @returns {string}
 */
export function iliadRange(regions) {
  const s = iliadSpan(regions);
  if (!s) return '';
  const { first: a, last: z } = s;
  if (a.book === z.book && a.line === z.line) return `${a.book}.${a.line}`;
  return `${a.book}.${a.line}–${z.book}.${z.line}`;
}

/**
 * The same range as a CTS URN, in the version of the manuscript the regions are of (`urn:cts:greekLit:tlg0012.tlg001.msA:1.5-1.38`),
 * for the `text` parameter of `physical-text.html`; "" if there is no *Iliad* line.
 * @param {{passage: string}[]} regions
 * @returns {string}
 */
export function iliadRangeUrn(regions) {
  const s = iliadSpan(regions);
  if (!s) return '';
  const { first: a, last: z } = s;
  return a.book === z.book && a.line === z.line ? `${s.version}${a.book}.${a.line}` : `${s.version}${a.book}.${a.line}-${z.book}.${z.line}`;
}

/**
 * The folio a page belongs to: the object ID of its URN without the `r` or `v` (`urn:cite2:hmt:msA.v1:12r` is folio `12`); "" if
 * the URN is empty.
 * @param {string} pageUrn
 * @returns {string}
 */
export function folioOf(pageUrn) {
  const id = pageUrn.trim().slice(pageUrn.lastIndexOf(':') + 1);
  return id.replace(/[rv]$/, '');
}

/**
 * @typedef {Object} FolioRow
 * @property {string} folio   Folio ID, e.g. `12`.
 * @property {number} sheet   Index of its sheet in the quire, 0 for the outermost.
 * @property {'first' | 'second'} side  Which folio of the bifolio sheet: the first (exterior recto) or the second (exterior verso).
 * @property {string} recto   URN of its recto page ("" if the data has none).
 * @property {string} verso   URN of its verso page.
 */
/**
 * @typedef {Object} FolioPair
 * @property {number} sheet   Index of the sheet, 0 for the outermost.
 * @property {number} top     Index in `rows` of the first folio of the sheet.
 * @property {number | null} bottom   Index in `rows` of the second folio; null if the sheet has only one folio in the data.
 */

/**
 * The folios of a quire in the order they lie in the codex, with the bifolio sheets that join them.  In a sheet the exterior recto
 * is the first folio and the exterior verso the second (the interior verso and recto are their other sides, used if an exterior page
 * is missing from the data).  The first folios of the sheets, outermost first, come first; the second folios follow, innermost first:
 * quire 1 of the Venetus A, with sheets 12–19, 13–18, 14–17, 15–16, has the folios 12 13 14 15 16 17 18 19, and each outer pair
 * brackets the pairs inside it.
 * @param {Quire} quire
 * @returns {{rows: FolioRow[], pairs: FolioPair[]}}
 */
export function quireFolios(quire) {
  /** @type {FolioRow[]} */ const firsts = [];
  /** @type {FolioRow[]} */ const seconds = [];
  quire.sheets.forEach((s, i) => {
    const p = s.pages;
    const a = folioOf(p.extrecto || p.intverso || '');
    const b = folioOf(p.extverso || p.intrecto || '');
    if (a) firsts.push({ folio: a, sheet: i, side: 'first', recto: p.extrecto, verso: p.intverso });
    if (b) seconds.push({ folio: b, sheet: i, side: 'second', recto: p.intrecto, verso: p.extverso });
  });
  const rows = [...firsts, ...seconds.reverse()];
  /** @type {FolioPair[]} */
  const pairs = [];
  quire.sheets.forEach((_, i) => {
    const top = rows.findIndex(r => r.sheet === i && r.side === 'first');
    const bottom = rows.findIndex(r => r.sheet === i && r.side === 'second');
    if (top >= 0 || bottom >= 0) pairs.push({ sheet: i, top: top >= 0 ? top : bottom, bottom: top >= 0 && bottom >= 0 ? bottom : null });
  });
  return { rows, pairs };
}

/**
 * Find what a `page` parameter names: a codex (a collection-level URN such as `urn:cite2:hmt:msA.v1:`) or a page of one
 * (`urn:cite2:hmt:msA.v1:12r`).
 * @param {QuireAnalysis[]} list
 * @param {string} urn
 * @returns {{index: number, quire: string, page: string} | null}  `index` is the manuscript's place in `list`; `quire` the ID of the quire
 *   that has the page ("" if the URN is of a codex, or the page is in no sheet); `page` the page URN, "" if of a codex.  Null if the
 *   URN is of no codex that has a quire analysis.
 */
export function locatePage(list, urn) {
  const u = urn.trim();
  const coll = collectionOfObject(u);
  if (!coll) return null;
  const index = list.findIndex(a => a.codex === coll);
  if (index < 0) return null;
  if (u === coll) return { index, quire: '', page: '' };
  const q = list[index].quires.find(q => q.sheets.some(s => Object.values(s.pages).includes(u)));
  return { index, quire: q ? q.id : '', page: u };
}
