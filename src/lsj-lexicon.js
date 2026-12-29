// @ts-check
/**
 * Logic for the lexicon app: the Liddell-Scott-Jones Greek lexicon as a delimited-text file (`seq|urn|key|entry`), the lemma made of
 * each headword, a search of the lemmata ignoring case and diacritics, and the markdown of the articles shown as HTML.
 * Pure functions; no DOM access.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { fold, blackwellCompare } from './stringsearch.js';

/** Where the lexicon is downloaded from. */
export const LEXICON_URL = 'https://shot.holycross.edu/lexica/lsj-articles.cex';

/** The header line of the lexicon file. */
export const LEXICON_HEADER = 'seq|urn|key|entry';

/**
 * Remove the marks of vowel length, the macron and the breve, from a text: `ἀᾱγής` becomes `ἀαγής`.  Other marks and the form of the
 * other characters are left as they are.
 * @param {string} text
 */
export function stripLength(text) {
  return [...text].map(cp => {
    const d = cp.normalize('NFD');
    const r = d.replace(/[\u0304\u0306]/g, '');
    return r === d ? cp : r.normalize('NFC');
  }).join('');
}

/**
 * The lemma of a headword: without digits (which tell homographs apart), without the hyphens inside it (`ἀασι-φόρος` becomes `ἀασιφόρος`;
 * a hyphen that is the last character stays, as in the prefix `ἀ-`), and without the macra and brevia that mark vowel length.
 * @param {string} key
 */
export function lemmaOfKey(key) {
  const k = key.replace(/\p{N}/gu, '').trim();
  const lemma = k.replace(/-/g, '') + (k.endsWith('-') ? '-' : '');
  return stripLength(lemma);
}

/**
 * @typedef {Object} LexEntry
 * @property {number} seq      Sequence number of the article (NaN if the file gives something else).
 * @property {string} seqText  The sequence value as written.
 * @property {string} urn
 * @property {string} key      The headword as written.
 * @property {string} lemma    `lemmaOfKey(key)`.
 * @property {string} folded   The lemma without case or diacritics, for searching.
 * @property {string} entry    The article in markdown.
 */

/**
 * The articles of a lexicon file.  Each line is split at its first three `|`: what follows is the article, which may have `|` in it.
 * @param {string} text
 * @returns {LexEntry[]}  In the order of the file.
 * @throws {Error} If the header line is not `seq|urn|key|entry`.
 */
export function parseLexicon(text) {
  const lines = text.split(/\r?\n/);
  const first = (lines.shift() ?? '').replace(/^\uFEFF/, '').trim();
  if (first !== LEXICON_HEADER) throw new Error(`the first line should be “${LEXICON_HEADER}”, not “${first.slice(0, 40)}”`);
  /** @type {LexEntry[]} */
  const out = [];
  for (const line of lines) {
    if (!line.trim() || line.startsWith('//')) continue;
    const a = line.indexOf('|'), b = line.indexOf('|', a + 1), c = line.indexOf('|', b + 1);
    if (a < 0 || b < 0 || c < 0) continue;
    const key = line.slice(b + 1, c).trim();
    const lemma = lemmaOfKey(key);
    const seqText = line.slice(0, a).trim();
    out.push({ seq: seqText === '' ? NaN : Number(seqText), seqText, urn: line.slice(a + 1, b).trim(), key, lemma, folded: fold(lemma), entry: line.slice(c + 1) });
  }
  return out;
}

/** Order of articles by sequence number (numbers first, in order; then anything else, as text). @param {LexEntry} a @param {LexEntry} b */
export function bySeq(a, b) {
  const x = Number.isFinite(a.seq), y = Number.isFinite(b.seq);
  if (x && y) return a.seq - b.seq;
  if (x !== y) return x ? -1 : 1;
  return a.seqText < b.seqText ? -1 : a.seqText > b.seqText ? 1 : 0;
}

/**
 * The articles whose lemma contains the query, ignoring case and diacritics, in the Blackwell order: the lemma that is the query, then lemmata
 * that begin with it, then those that contain it, each alphabetical (ignoring diacritics); articles with the same lemma by sequence number.
 * @param {LexEntry[]} entries
 * @param {string} input  The query as typed.
 * @returns {LexEntry[]}
 */
export function searchLexicon(entries, input) {
  const q = fold(input);
  if (!q) return [];
  const blackwell = blackwellCompare(q, /** @type {(e: LexEntry) => string} */ (e => e.folded));
  return entries.filter(e => e.folded.includes(q)).sort((a, b) => blackwell(a, b) || bySeq(a, b));
}

/**
 * The articles whose lemma is one of a set of lemmata, ignoring case and diacritics.
 * @param {LexEntry[]} entries
 * @param {Set<string>} folded  Folded lemmata (`fold`), as `readLemmaSet` finds them.
 * @returns {LexEntry[]}  In the order of `entries`.
 */
export function attestedEntries(entries, folded) {
  return entries.filter(e => e.folded !== '' && folded.has(e.folded));
}

/** @param {string} s */
const escapeHtml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The markdown of an article as HTML: `code` spans, **bold** and *italic*; everything else is text (and any HTML in it is shown as written).
 * @param {string} md
 */
export function articleHtml(md) {
  return escapeHtml(md).split(/(`[^`]+`)/).map(part => {
    if (part.length > 1 && part.startsWith('`') && part.endsWith('`')) return `<code>${part.slice(1, -1)}</code>`;
    return part
      .replace(/\*\*(?=\S)([^*]+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(?=\S)([^*]+?)\*/g, '<em>$1</em>');
  }).join('');
}
