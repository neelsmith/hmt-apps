import { HEXAMETER_COLUMNS, bucolicOfFields } from './hexameter.js';

// Reading and merging files of hexameter scansions (the files that hexametergrid-archive.html downloads): `|`-delimited
// text with a header line of the columns of HEXAMETER_COLUMNS and a row for each reading of each passage.

/**
 * Rows from the text of a scansion file (the file of hexametergrid-archive.html, whose header line starts `urn|accepted|texturn|…`; an older
 * file without `urn`, whose `urn` column holds the text URN, is read as well).  The header line names the columns (in any order, but all of them and no
 * others, except an optional `urn`, the row's CITE2 URN, and `bucolic`, which an older file does not have: it is then worked out from the text and the syllables); blank lines and lines beginning `//` are ignored.  `accepted` must be `true` or `false`.  Each row also
 * has `ref`, the passage part of its URN.
 * @param {string} text
 * @returns {HexameterRow[]}
 * @throws {Error} with a message naming the line, if the file is not a scansion file
 */
export function parseScanCex(text) {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  /** @type {string[] | null} */ let cols = null;
  /** @type {HexameterRow[]} */ const rows = [];
  lines.forEach((line, i) => {
    if (!line.trim() || line.startsWith('//')) return;
    const f = line.split('|');
    if (!cols) {
      // a file made before the `texturn` column existed has the text URN in `urn` and no collection URN
      if (f.includes('urn') && !f.includes('texturn')) f[f.indexOf('urn')] = 'texturn';
      const allowed = ['urn', ...HEXAMETER_COLUMNS];
      const missing = HEXAMETER_COLUMNS.filter(c => c !== 'bucolic' && !f.includes(c));
      const extra = f.filter(c => !allowed.includes(c));
      if (missing.length || extra.length || new Set(f).size !== f.length) {
        throw new Error(`line ${i + 1} is not the header line of a scansion file` +
          (missing.length ? ` (missing: ${missing.join(', ')})` : extra.length ? ` (unknown: ${extra.join(', ')})` : ''));
      }
      cols = f;
      return;
    }
    if (f.length !== cols.length) throw new Error(`line ${i + 1} has ${f.length} values, but the header has ${cols.length}`);
    /** @type {any} */ const row = {};
    cols.forEach((c, k) => { row[c] = f[k]; });
    const a = String(row.accepted).trim().toLowerCase();
    if (a !== 'true' && a !== 'false') throw new Error(`line ${i + 1}: accepted is "${row.accepted}", not true or false`);
    row.accepted = a === 'true';
    if (row.bucolic === undefined) row.bucolic = bucolicOfFields(String(row.text), [1, 2, 3, 4].map(k => String(row['syll' + k])));
    row.ref = String(row.texturn).split(':').slice(4).join(':');
    if (row.urn !== undefined && !/^urn:cite2:[^:\s]+:[^:\s]+:[^:\s]+$/.test(row.urn)) delete row.urn;   // only a CITE2 URN is kept, and only to find the collection
    rows.push(row);
  });
  if (!cols) throw new Error('the file is empty (no header line)');
  return rows;
}

// the analysis of syllables and meter: everything but `accepted` and the placement of the caesura
/**
 * The collection URN of the first row with a CITE2 URN in its `urn` column (the identifier removed), or ''.
 * @param {HexameterRow[]} rows
 */
export function collectionOfRows(rows) {
  const r = rows.find(x => typeof x.urn === 'string');
  return r ? String(r.urn).replace(/[^:]*$/, '') : '';
}

const ANALYSIS_COLUMNS = HEXAMETER_COLUMNS.filter(c => c !== 'accepted' && c !== 'caesura' && c !== 'bucolic');

/** @param {HexameterRow[]} rows @returns {Map<string, HexameterRow[]>} the rows of each passage URN, in order of first appearance */
function byPassage(rows) {
  /** @type {Map<string, HexameterRow[]>} */ const m = new Map();
  for (const r of rows) { const k = String(r.texturn); if (!m.has(k)) m.set(k, []); /** @type {HexameterRow[]} */ (m.get(k)).push(r); }
  return m;
}
const copy = (/** @type {HexameterRow[]} */ rows) => rows.map(r => Object.assign({}, r));

/**
 * Merge an old scansion file into a new one, passage by passage (a passage is identified by its URN; its rows are its
 * readings).  For a passage in both files:
 *  1. if the text differs, the new rows replace the old;
 *  2. if the text is the same,
 *     a. and the rows are identical except that an old row has `accepted` true and the new does not, the old rows are kept
 *        (the same goes for rows identical in every column, including `accepted`, and for old false against new true:
 *        an old decision stands when nothing else differs);
 *     b. and the rows have the same analysis of syllables and meter (result, status, feet, syllables) and differ only in
 *        the placement of the caesura, each old row is kept if its `accepted` is true, and replaced by the new row if not;
 *     c. and the analyses differ in any other way (the number of readings, result, status, feet, syllables), the new rows replace the old.
 * A passage only in the new file is added.  A passage only in the old file is kept.  The order is that of the new file,
 * then the passages found only in the old file, in their order there.  Nothing is assumed about how references sort.
 * @param {HexameterRow[]} oldRows
 * @param {HexameterRow[]} newRows
 * @returns {{rows: HexameterRow[], counts: Record<string, number>, changes: Record<string, string[]>}}
 *   `changes` lists the URNs of the passages in each case: `added`, `replacedText`, `replacedAnalysis`,
 *   `caesuraReplaced` (rule b, a new row replaces an old one that was not accepted), `caesuraKept` (rule b, accepted old rows kept; none replaced),
 *   `acceptedKept` (rule a: an old row is accepted and the new is not), `acceptedDiffers` (same analysis; accepted differs the other way),
 *   `unchanged` (identical), `onlyOld`.
 */
export function mergeScansions(oldRows, newRows) {
  const oldBy = byPassage(oldRows), newBy = byPassage(newRows);
  /** @type {Record<string, string[]>} */
  const changes = { added: [], replacedText: [], replacedAnalysis: [], caesuraReplaced: [], caesuraKept: [], acceptedKept: [], acceptedDiffers: [], unchanged: [], onlyOld: [] };
  /** @type {HexameterRow[]} */ const out = [];
  for (const [urn, nw] of newBy) {
    const old = oldBy.get(urn);
    if (!old) { changes.added.push(urn); out.push(...copy(nw)); continue; }
    if (old[0].text !== nw[0].text) { changes.replacedText.push(urn); out.push(...copy(nw)); continue; }
    const same = old.length === nw.length && old.every((r, i) => ANALYSIS_COLUMNS.every(c => r[c] === nw[i][c]));
    if (!same) { changes.replacedAnalysis.push(urn); out.push(...copy(nw)); continue; }
    const caesuraDiffers = old.map((r, i) => r.caesura !== nw[i].caesura);
    if (caesuraDiffers.some(Boolean)) {
      const keep = old.map((r, i) => !caesuraDiffers[i] || r.accepted);      // rule b
      (keep.every(Boolean) ? changes.caesuraKept : changes.caesuraReplaced).push(urn);
      out.push(...copy(old.map((r, i) => (keep[i] ? r : nw[i]))));
      continue;
    }
    if (old.every((r, i) => r.accepted === nw[i].accepted)) changes.unchanged.push(urn);
    else if (old.some((r, i) => r.accepted && !nw[i].accepted)) changes.acceptedKept.push(urn);
    else changes.acceptedDiffers.push(urn);
    out.push(...copy(old));
  }
  for (const [urn, old] of oldBy) if (!newBy.has(urn)) { changes.onlyOld.push(urn); out.push(...copy(old)); }
  const counts = Object.fromEntries(Object.entries(changes).map(([k, v]) => [k, v.length]));
  counts.passages = new Set(out.map(r => r.texturn)).size;
  return { rows: out, counts, changes };
}
