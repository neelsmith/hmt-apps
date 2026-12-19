import { ctsVersionOf, collectionOfObject } from './hmt-release.js';
import { Hexameter, cleanScanText, readingDisplay, bucolicOfFields, QUANTITY_MARKS } from './hexameter.js';

// The scansions of Iliad lines in a release, for scansion.html: the collections that follow the scansion data model, the records
// of them that are accepted, and the syllables of a record for display (src/scan-view.js).  Needs src/hexameter.js.

export const SCANSION_MODEL = 'urn:cite2:hmt:datamodels.v1:scansion';

/**
 * The accepted records of every collection documented in `datamodels` as following the scansion data model, by passage: the key is
 * the version-level CTS URN of the line with its reference (`urn:cts:greekLit:tlg0012.tlg001.msA:1.1`), made from the record's
 * `texturn` (`urn:cts:greekLit:tlg0012.tlg001.msA.scanned:1.1`, whatever the exemplar name).  A line with several accepted
 * records (readings) has them all, in release order.  A record is accepted if its `accepted` is `true` (any case).
 * @param {import('./hmt-release.js').HmtRelease} release
 * @returns {Map<string, Record<string, string>[]>}
 */
export function scansionRecords(release) {
  const wanted = new Set(release.dataModels().filter(m => m.model === SCANSION_MODEL).map(m => m.collection));
  /** @type {Map<string, Record<string, string>[]>} */ const out = new Map();
  if (!wanted.size) return out;
  for (const block of release.citeData()) {
    if (!block.collections.some(c => wanted.has(c))) continue;
    const urnField = block.header.find(h => h.toLowerCase() === 'urn');
    const textUrnField = block.header.find(h => h.toLowerCase() === 'texturn');
    if (!urnField || !textUrnField) continue;
    for (const row of block.rows) {
      if (!wanted.has(collectionOfObject(row[urnField]) ?? '')) continue;
      if (String(row.accepted ?? '').trim().toLowerCase() !== 'true') continue;
      const m = /^(urn:cts:[^:]+:[^:]+:)(.*)$/.exec(row[textUrnField] ?? '');
      const version = m && ctsVersionOf(m[1]);
      if (!m || !version || !m[2]) continue;
      const key = version + m[2];
      const list = out.get(key);
      if (list) list.push(row); else out.set(key, [row]);
    }
  }
  return out;
}

/**
 * Does a record scan this text?  The text the scansion was made from is the text with the quantity marks left out and the
 * white space collapsed (as hexametergrid-archive.html makes it).
 * @param {Record<string, string>} record
 * @param {string} rawText  The text of the line as the release has it.
 */
export function recordScansText(record, rawText) {
  return String(record.text ?? '').trim() === Hexameter.clean(cleanScanText(rawText));
}

/** The index of the syllable that a caesura code (`3.1`: after the first syllable of the third foot) follows, or -1.  @param {{foot: boolean}[]} syllables @param {string} code */
export function caesuraIndexOf(syllables, code) {
  const m = /^(\d+)\.(\d+)$/.exec((code || '').trim());
  if (!m) return -1;
  let foot = 0, first = 0;
  /** @type {number[]} */ const starts = [];
  syllables.forEach((s, i) => { if (i === 0 || s.foot) { foot++; starts[foot] = i; } });
  first = starts[Number(m[1])];
  return first === undefined ? -1 : first + Number(m[2]) - 1;
}

/**
 * The syllables of a record for display.  The record has the feet (`foot1`–`foot6`) and the syllables of each foot
 * (`syll1`–`syll6`, space-separated, which cannot always tell where a syllable with a space in it begins).  So the text of the
 * record is scanned again, and the reading of it that has the record's feet and syllables is used: `exact` is true, and each syllable has its own
 * value.  If no reading agrees (the record was edited) the record is taken as it is: a foot whose syllables
 * and feet match in number is shown syllable by syllable, any other foot as one block with its pattern above.  The caesura is
 * always the record's own.
 * @param {Record<string, string>} record
 * `bucolicAfter` is the index of the last syllable of the fourth foot if the line has bucolic diaeresis (the record's `bucolic`, or
 * worked out from its text and syllables if it has none), -1 if not.
 * @returns {{syllables: import('./scan-view.js').ViewSyllable[], caesuraAfter: number, bucolicAfter: number, exact: boolean}}
 */
export function recordReading(record) {
  const r = recordReadingBase(record);
  let b = String(record.bucolic ?? '').trim().toLowerCase();
  if (b !== 'true' && b !== 'false') b = bucolicOfFields(String(record.text ?? ''), [1, 2, 3, 4].map(i => String(record['syll' + i] ?? '')));
  let bucolicAfter = -1;
  if (b === 'true') { let n = 0; r.syllables.forEach((s, i) => { if (s.foot && ++n === 4) bucolicAfter = i - 1; }); }
  return { ...r, bucolicAfter };
}

/** @param {Record<string, string>} record  @returns {{syllables: import('./scan-view.js').ViewSyllable[], caesuraAfter: number, exact: boolean}} */
function recordReadingBase(record) {
  const feet = [1, 2, 3, 4, 5, 6].map(i => String(record['foot' + i] ?? '').trim());
  const sylls = [1, 2, 3, 4, 5, 6].map(i => String(record['syll' + i] ?? '').trim());
  let found = null;
  try {
    const a = Hexameter.analyse(Hexameter.clean(cleanScanText(String(record.text ?? ''))));
    found = a.readings.find((/** @type {any} */ r) => r.layout.feet.length === 6 && r.layout.feet.join('|') === feet.join('|') && r.layout.syllables.join('|') === sylls.join('|'));
  } catch { /* no reading */ }
  if (found) {
    const d = readingDisplay(found);
    return { syllables: d.syllables, caesuraAfter: caesuraIndexOf(d.syllables, record.caesura), exact: true };
  }
  /** @type {import('./scan-view.js').ViewSyllable[]} */ const syllables = [];
  let aligned = true;
  feet.forEach((pattern, f) => {
    const tokens = sylls[f].split(/\s+/).filter(Boolean);
    if (tokens.length === pattern.length) {
      tokens.forEach((t, i) => syllables.push({ text: t, q: pattern[i] === 'u' ? 'u' : pattern[i] === 'x' ? 'x' : '-', foot: f > 0 && i === 0, wordEnd: false }));
    } else {
      aligned = false;
      syllables.push({ text: tokens.join(' '), q: '-', qText: [...pattern].map(ch => QUANTITY_MARKS[ch === 'u' ? 'u' : ch === 'x' ? 'x' : '-']).join(''), foot: f > 0, wordEnd: false });
    }
  });
  return { syllables, caesuraAfter: aligned ? caesuraIndexOf(syllables, record.caesura) : -1, exact: false };
}
