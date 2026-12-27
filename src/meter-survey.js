// @ts-check
/**
 * Logic for `metersurvey.html`: how often words begin at each metrical slot of the scanned lines of the *Iliad*, and, for one slot,
 * how often each lemma has a word that begins there.  Pure functions; no DOM access.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { locateToken, occurrenceOf } from './lemmata.js';
import { groupForms } from './stringsearch.js';

/**
 * Order slot ids (`foot.syllable`) by foot, then syllable.
 * @param {string} a
 * @param {string} b
 */
export function compareSlots(a, b) {
  const [fa, sa] = a.split('.').map(Number), [fb, sb] = b.split('.').map(Number);
  return fa - fb || sa - sb;
}

/**
 * @typedef {Object} SlotWord  A word of a scanned line that begins at a slot.
 * @property {string} pk     Passage key of the line.
 * @property {string} text   The word as written.
 * @property {number} start  Offsets in the text of the line.
 * @property {number} end
 */

/**
 * The words that begin at each slot.  A word begins at the slot of its first syllable.
 * @param {{pk: string, line: {slots: string[], tokens: {text: string, start: number, end: number, first: number}[]}}[]} lines
 * @returns {Map<string, SlotWord[]>}  Slot id to its words, in the order of the lines.
 */
export function wordsBySlot(lines) {
  /** @type {Map<string, SlotWord[]>} */ const out = new Map();
  for (const { pk, line } of lines) {
    for (const t of line.tokens) {
      const id = line.slots[t.first];
      if (id === undefined) continue;
      const w = { pk, text: t.text, start: t.start, end: t.end };
      const list = out.get(id);
      if (list) list.push(w); else out.set(id, [w]);
    }
  }
  return out;
}

/**
 * The slots with their counts, in metrical order.
 * @param {Map<string, unknown[]>} bySlot
 * @returns {{slot: string, count: number}[]}
 */
export function slotCounts(bySlot) {
  return [...bySlot].map(([slot, list]) => ({ slot, count: list.length })).sort((a, b) => compareSlots(a.slot, b.slot));
}

/**
 * The lemmatized tokens of each line of one version's *Iliad*, from the lemmatization data.
 * @param {import('./lemmata.js').LemmaData} d
 * @param {Set<number>} versionIx  Indexes in `d.versions` of the version (see `iliadVersionIndexes`).
 * @returns {Map<string, {token: string, n: number, lemma: string}[]>}  Passage key to its tokens.
 */
export function lemmaTokensByLine(d, versionIx) {
  /** @type {Map<string, {token: string, n: number, lemma: string}[]>} */ const out = new Map();
  for (const e of d.list) {
    for (let i = 0; i < e.v.length; i++) {
      if (!versionIx.has(e.v[i])) continue;
      const o = occurrenceOf(d, e, i);
      if (!o.key) continue;
      const rec = { token: o.token, n: o.n, lemma: e.lemma };
      const list = out.get(o.key);
      if (list) list.push(rec); else out.set(o.key, [rec]);
    }
  }
  return out;
}

/**
 * The lemma of each word of a line, by where the word starts in the text: each lemmatized token is found in the text of the line (by its
 * number, or failing that by its string; see `locateToken`).
 * @param {string} text  The text of the line.
 * @param {{token: string, n: number, lemma: string}[]} tokens
 * @returns {Map<number, string>}  Start offset to lemma.
 */
export function lemmaAtStarts(text, tokens) {
  /** @type {Map<number, string>} */ const out = new Map();
  for (const t of tokens) {
    const loc = locateToken([{ part: '', text }], t.token, t.n);
    if (loc.hits.length === 1) out.set(loc.hits[0].start, t.lemma);
  }
  return out;
}

/**
 * The lemmata of some words, counted: most frequent first, then alphabetical.  Words with no lemma are counted apart.
 * @param {(string | undefined)[]} lemmata  One per word, undefined where the word has none.
 * @returns {{rows: {lemma: string, count: number}[], unlemmatized: number}}
 */
export function lemmaCounts(lemmata) {
  /** @type {Map<string, number>} */ const m = new Map();
  let unlemmatized = 0;
  for (const l of lemmata) { if (l === undefined) unlemmatized++; else m.set(l, (m.get(l) ?? 0) + 1); }
  const rows = [...m].map(([lemma, count]) => ({ lemma, count })).sort((a, b) => b.count - a.count || (a.lemma < b.lemma ? -1 : a.lemma > b.lemma ? 1 : 0));
  return { rows, unlemmatized };
}

/** `#m=<manuscript version URN>[&s=<slot>[&l=<lemma>[&p=<passage>]]]`. @param {{ms: string, slot?: string, lemma?: string, passage?: string}} w */
export function formatSurveyHash(w) {
  let h = `#m=${encodeURIComponent(w.ms)}`;
  if (w.slot) {
    h += `&s=${encodeURIComponent(w.slot)}`;
    if (w.lemma) h += `&l=${encodeURIComponent(w.lemma)}`;
    if (w.lemma && w.passage) h += `&p=${encodeURIComponent(w.passage)}`;
  }
  return h;
}

/** @param {string} hash @returns {{ms: string, slot: string, lemma: string, passage: string}} */
export function parseSurveyHash(hash) {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const slot = /^\d+\.\d+$/.test(p.get('s') ?? '') ? /** @type {string} */ (p.get('s')) : '';
  return { ms: p.get('m') ?? '', slot, lemma: slot ? p.get('l') ?? '' : '', passage: slot ? p.get('p') ?? '' : '' };
}

/**
 * The words that begin at a slot, grouped by lemma.
 * @param {SlotWord[]} words
 * @param {(string | undefined)[]} lemmata  The lemma of each word (same order), undefined for none.
 * @returns {Map<string, SlotWord[]>}
 */
export function wordsByLemma(words, lemmata) {
  /** @type {Map<string, SlotWord[]>} */ const out = new Map();
  words.forEach((w, i) => {
    const l = lemmata[i];
    if (l === undefined) return;
    const list = out.get(l);
    if (list) list.push(w); else out.set(l, [w]);
  });
  return out;
}

/**
 * Words grouped under their forms, most frequent first.  Accents, breathings and case are ignored (`groupForms`); a form is named by its
 * most frequent spelling.
 * @param {SlotWord[]} words
 * @returns {{form: string, words: SlotWord[]}[]}
 */
export function formsOfWords(words) {
  return groupForms(words, w => w.text).map(g => ({ form: g.form, words: g.items }));
}
