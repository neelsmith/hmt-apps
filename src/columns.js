// @ts-check
/**
 * The parallel columns of `multitext.html`: a passage of the *Iliad* in a reference version, with the same
 * lines of every other version of the *Iliad* that has them, the words that differ from the reference marked (punctuation ignored; differences only of accents, breathings or case are minor), and for
 * each line of each version the scholia indexed to that version.  No DOM access.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { resolveRange, commentarySpans, annotateRange } from './iliad-scholia.js';
import { weave } from './interweave.js';

/** A word without its punctuation (and elision marks); a word that is all punctuation stays as it is. @param {string} w */
const noPunct = w => w.replace(/[\p{P}\p{Sk}]/gu, '') || w;
/**
 * A word as compared for significant differences: no punctuation, accents, breathings (or other combining marks, such as the iota
 * subscript), in lower case, with the final sigma as an ordinary one.  Words that have the same key but are not spelled alike differ only
 * in a minor way.
 * @param {string} w
 */
const colKey = w => noPunct(w).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ς/g, 'σ');

/**
 * A segment of a comparison: a stretch that is the same (`text`), a significant difference (`base` and `alt`), or a word that differs
 * only in accents, breathings or case (`base` and `alt`, with `minor` true).
 * @typedef {import('./interweave.js').Segment | {base: string, alt: string, minor: true}} ColSegment
 */

/**
 * Compare a line with the reference line, word by word, ignoring punctuation.  Words that differ in more than accents, breathings and
 * case are significant differences; words that differ only in those are minor ones (segments with `minor`, one for each word).  The
 * segments hold the words as each text has them (equal stretches in the line's own spelling, with its punctuation).
 * @param {string} ref @param {string} line
 * @returns {ColSegment[]}
 */
export function compareLines(ref, line) {
  const a = ref.split(/\s+/).filter(Boolean), b = line.split(/\s+/).filter(Boolean);
  const segs = weave(a.map(colKey).join(' '), b.map(colKey).join(' '));
  let i = 0, j = 0;
  const count = (/** @type {string} */ t) => t.split(/\s+/).filter(Boolean).length;
  /** @type {ColSegment[]} */
  const out = [];
  for (const seg of segs) {
    if ('text' in seg) {
      const n = count(seg.text);
      /** @type {string[]} */
      let run = [];
      const flush = () => { if (run.length) out.push({ text: run.join(' ') }); run = []; };
      for (let k = 0; k < n; k++) {
        if (noPunct(a[i + k]) === noPunct(b[j + k])) run.push(b[j + k]);
        else { flush(); out.push({ base: a[i + k], alt: b[j + k], minor: true }); }
      }
      flush();
      i += n; j += n;
    } else {
      const n = count(seg.base), m = count(seg.alt);
      out.push({ base: a.slice(i, i + n).join(' '), alt: b.slice(j, j + m).join(' ') });
      i += n; j += m;
    }
  }
  return out;
}

/** Most lines shown (a whole book is about 600). */
export const COL_MAX_ROWS = 600;

/**
 * @typedef {Object} ColumnLine
 * @property {string} text
 * @property {string[]} scholia    Scholia indexed to this line of this version (URNs).
 * @property {ColSegment[] | null} segments  The text compared with the reference line (null in the reference column, or if the reference lacks the line).
 */

/**
 * @typedef {Object} Column
 * @property {string} urn          Version URN.
 * @property {string} label
 * @property {string} kind         The text used (`diplomatic`, `normalized`): the requested one if the version has it.
 * @property {Map<string, ColumnLine>} lines   By reference; only the lines this version has.
 * @property {number} different    Lines whose text differs significantly from the reference's.
 * @property {number} minor        Lines that differ from it only in minor ways (accents, breathings, case).
 */

/**
 * @typedef {Object} Columns
 * @property {string[]} refs       The references of the passage in the reference version, in its order (at most `COL_MAX_ROWS`).
 * @property {number} omitted      Lines of the passage not shown, beyond the limit.
 * @property {Column[]} columns    The reference version first, then the others in the order of `versions`, each with at least one of the lines.
 * @property {number} scholiaTotal Distinct scholia shown in all columns.
 */

/**
 * @param {{urn: string, label: string, online: boolean, texts: {urn: string, kind: string}[]}[]} versions
 * @param {Map<string, import('./text-index.js').TextIndex>} textIndex
 * @param {{scholion: string, target: string}[]} pairs  The commentary index.
 * @returns {(refVersion: string, kind: string, input: string) => Columns | {error: string}}
 */
export function createColumns(versions, textIndex, pairs) {
  /** @type {Map<string, {scholion: string, start: number, end: number}[]>} */
  const spanCache = new Map();
  const spansOf = (/** @type {string} */ version, /** @type {import('./text-index.js').TextIndex} */ text) => {
    let s = spanCache.get(text.urn);
    if (!s) { s = commentarySpans(pairs, version, text).spans; spanCache.set(text.urn, s); }
    return s;
  };
  /** The text of a version of the requested kind (else its first). */
  const pick = (/** @type {typeof versions[number]} */ v, /** @type {string} */ kind) => {
    const t = v.texts.find(x => x.kind === kind) ?? v.texts[0];
    const text = t ? textIndex.get(t.urn) : undefined;
    return t && text ? { kind: t.kind, text } : null;
  };

  return (refVersion, kind, input) => {
    const ref = versions.find(v => v.urn === refVersion);
    const refText = ref ? pick(ref, kind) : null;
    if (!ref || !refText) return { error: 'The reference version has no text in this release.' };
    const range = resolveRange(refText.text, input);
    if ('error' in range) return { error: `${ref.label}: ${range.error}` };
    const all = refText.text.refs.slice(range.start, range.end + 1);
    const refs = all.slice(0, COL_MAX_ROWS);

    /** @type {Column[]} */
    const columns = [];
    const scholia = new Set();
    for (const v of [ref, ...versions.filter(x => x.urn !== ref.urn && x.online)]) {
      const picked = v === ref ? refText : pick(v, kind);
      if (!picked) continue;
      const { text } = picked;
      const here = refs.filter(r => text.pos.has(r));
      if (!here.length) continue;
      const positions = here.map(r => /** @type {number} */ (text.pos.get(r)));
      const annotated = annotateRange(text, { start: Math.min(...positions), end: Math.max(...positions) }, spansOf(v.urn, text));
      const byRef = new Map(annotated.lines.map(l => [l.ref, l]));
      /** @type {Map<string, ColumnLine>} */
      const lines = new Map();
      let different = 0, minor = 0;
      for (const r of here) {
        const l = byRef.get(r);
        const t = text.texts[/** @type {number} */ (text.pos.get(r))];
        const refLine = refText.text.texts[/** @type {number} */ (refText.text.pos.get(r))];
        const segments = v === ref ? null : compareLines(refLine, t);
        if (segments && segments.some(g => 'base' in g && !('minor' in g))) different++;
        else if (segments && segments.some(g => 'minor' in g)) minor++;
        for (const s of l?.scholia ?? []) scholia.add(s);
        lines.set(r, { text: t, scholia: l?.scholia ?? [], segments });
      }
      columns.push({ urn: v.urn, label: v.label, kind: picked.kind, lines, different, minor });
    }
    return { refs, omitted: all.length - refs.length, columns, scholiaTotal: scholia.size };
  };
}
