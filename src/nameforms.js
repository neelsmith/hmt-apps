// @ts-check
/**
 * String forms of the proper names of a release, for `nameforms.html`: how often each name (a personal, geographic or ethnic
 * name, identified by its id) occurs written in each form, ignoring accents, breathings and other diacritics.
 *
 * The name indexes say where a name occurs by a passage URN with an `@` extension holding the exact string of the
 * passage that is the name: `urn:cts:greekLit:tlg0012.tlg001.msA:1.5@Διὸς`.  When the same string occurs more than
 * once in the passage, each occurrence is indexed with its number: `…:1.5@Διὸς[1]`, `…:1.5@Διὸς[2]`.  A row with no
 * extension (an older release) has no form.
 *
 * Pure functions; no DOM access.  Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { passageKey } from './propernames.js';

/**
 * A form of a name, as it is indexed in a passage.
 * @typedef {Object} FormOccurrence
 * @property {import('./propernames.js').NameKind} kind
 * @property {string} id
 * @property {string} urn         The indexed passage, without the extension (`urn:cts:greekLit:tlg0012.tlg001.msA:1.5`).
 * @property {string} key         Passage key (version URN + reference, as `passageKey`; no `.lemma` or `.comment`).
 * @property {string | null} form The string as written, or null if the index row has no `@` extension.
 * @property {number} n           Which occurrence of the string in the passage (from 1).
 */

/**
 * Fold a form for comparison: no accents, breathings or other combining marks, lower case, and `ς` as `σ`.
 * @param {string} s
 */
export function foldForm(s) {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ς/g, 'σ').normalize('NFC');
}

/**
 * Read a passage as a name index writes it.
 * @param {string} passage  `urn:cts:greekLit:tlg0012.tlg001.msA:1.5@Διὸς[2]`, or without the extension.
 * @returns {{urn: string, key: string, form: string | null, n: number} | null}  Null if it is not a CTS passage URN.
 */
export function parseIndexPassage(passage) {
  const s = passage.trim();
  const at = s.indexOf('@');
  const urn = at < 0 ? s : s.slice(0, at);
  const key = passageKey(urn);
  if (!key) return null;
  if (at < 0) return { urn, key, form: null, n: 1 };
  const m = /^(.*?)(?:\[(\d+)\])?$/su.exec(s.slice(at + 1));
  const form = m ? m[1] : s.slice(at + 1);
  return { urn, key, form: form || null, n: m && m[2] ? Number(m[2]) : 1 };
}

/**
 * All the indexed occurrences of names, with their forms.  An index row repeated exactly (same name, passage, form and
 * number) is counted once.
 * @param {import('./propernames.js').NameData} names  From `readNames`.
 * @returns {{occurrences: FormOccurrence[], duplicates: number}}
 */
export function formOccurrences(names) {
  /** @type {FormOccurrence[]} */
  const occurrences = [];
  const seen = new Set();
  let duplicates = 0;
  for (const o of names.occurrences) {
    const p = parseIndexPassage(o.passage);
    if (!p) continue;
    const id = `${o.kind}\t${o.id}\t${p.urn}\t${p.form}\t${p.n}`;
    if (seen.has(id)) { duplicates++; continue; }
    seen.add(id);
    occurrences.push({ kind: o.kind, id: o.id, urn: p.urn, key: p.key, form: p.form, n: p.n });
  }
  return { occurrences, duplicates };
}

/**
 * A form of a name, with all its occurrences.
 * @typedef {Object} FormRow
 * @property {string} fold          Folded form (empty when the index gives none).
 * @property {string} display       The most common spelling (the first of equals); empty when the index gives none.
 * @property {[string, number][]} spellings  Every spelling and how often it occurs, most common first.
 * @property {number} count
 * @property {FormOccurrence[]} occurrences  In index order.
 */

/**
 * A name with its forms.
 * @typedef {Object} NameForms
 * @property {import('./propernames.js').NameEntry} entry
 * @property {number} total
 * @property {FormRow[]} forms   Most frequent first; ties in alphabetical order of the folded form.
 */

/**
 * Group occurrences by name, and each name's by folded form.
 * @param {import('./propernames.js').NameData} names
 * @param {FormOccurrence[]} occurrences
 * @returns {NameForms[]}  In the order of the names in each kind (by label), personal names first.
 */
export function groupForms(names, occurrences) {
  /** @type {Map<string, Map<string, FormOccurrence[]>>} */
  const byName = new Map();
  for (const o of occurrences) {
    const key = `${o.kind}:${o.id}`;
    let forms = byName.get(key);
    if (!forms) { forms = new Map(); byName.set(key, forms); }
    const fold = o.form === null ? '' : foldForm(o.form);
    const list = forms.get(fold);
    if (list) list.push(o); else forms.set(fold, [o]);
  }
  /** @type {NameForms[]} */
  const out = [];
  for (const kind of ['pers', 'place', 'ethnic']) {
    for (const entry of names.byKind[/** @type {import('./propernames.js').NameKind} */ (kind)]) {
      const forms = byName.get(entry.key);
      if (!forms) continue;
      /** @type {FormRow[]} */
      const rows = [];
      for (const [fold, occ] of forms) {
        /** @type {Map<string, number>} */
        const sp = new Map();
        for (const o of occ) if (o.form !== null) sp.set(o.form, (sp.get(o.form) ?? 0) + 1);
        const spellings = /** @type {[string, number][]} */ ([...sp].sort((a, b) => b[1] - a[1]));
        rows.push({ fold, display: spellings.length ? spellings[0][0] : '', spellings, count: occ.length, occurrences: occ });
      }
      rows.sort((a, b) => b.count - a.count || a.fold.localeCompare(b.fold, 'el'));
      out.push({ entry, total: rows.reduce((s, r) => s + r.count, 0), forms: rows });
    }
  }
  return out;
}

/**
 * Sort names, in a new array.  By label, or by total count (most first; ties by label).
 * @param {NameForms[]} groups
 * @param {'name' | 'count'} by
 */
export function sortNames(groups, by) {
  const label = (/** @type {NameForms} */ a, /** @type {NameForms} */ b) =>
    a.entry.label.localeCompare(b.entry.label, 'en') || a.entry.id.localeCompare(b.entry.id, 'en', { numeric: true });
  return [...groups].sort((a, b) => by === 'count' ? b.total - a.total || label(a, b) : label(a, b));
}

/**
 * Whether a name matches what was typed in a find box: the label (accents and case ignored), the id, or one of the forms.
 * @param {NameForms} g
 * @param {string} query
 */
export function nameMatches(g, query) {
  const q = foldForm(query.trim());
  if (!q) return true;
  return foldForm(g.entry.label).includes(q) || g.entry.id.toLowerCase().includes(q) || g.forms.some(f => f.fold.includes(q));
}

// --- the text of the passages -----------------------------------------------------

/** @typedef {{urn: string, text: string}} TextPiece */
/** @typedef {Map<string, {diplomatic?: TextPiece, normalized?: TextPiece}>} TextIndex */

/** Key of a text passage without its exemplar, keeping `.lemma` and `.comment`: `version:ref`.  @param {string} urn @returns {string | null} */
function textKey(urn) {
  const m = /^(urn:cts:[^:]+:)([^:]+):(.+)$/.exec(urn.trim());
  return m ? `${m[1]}${m[2].split('.').slice(0, 3).join('.')}:${m[3]}` : null;
}

/**
 * Index the diplomatic and normalized text of every passage.
 * @param {{urn: string, text: string}[]} passages  `release.ctsData()`.
 * @returns {TextIndex}
 */
export function buildTextIndex(passages) {
  /** @type {TextIndex} */
  const index = new Map();
  for (const p of passages) {
    const m = /^(urn:cts:[^:]+:[^:]+)\.(diplomatic|normalized):(.+)$/.exec(p.urn);
    if (!m) continue;
    const key = textKey(`${m[1]}:${m[3]}`);
    if (!key) continue;
    const e = index.get(key) ?? {};
    e[/** @type {'diplomatic' | 'normalized'} */ (m[2])] = { urn: p.urn, text: p.text };
    index.set(key, e);
  }
  return index;
}

/**
 * Where the n-th occurrence of a string is in a text.
 * @param {string} text
 * @param {string} form
 * @param {number} n  From 1.
 * @returns {{start: number, end: number} | null}
 */
export function locateForm(text, form, n) {
  if (!form) return null;
  let from = 0, i = -1;
  for (let k = 0; k < Math.max(1, n); k++) {
    i = text.indexOf(form, from);
    if (i < 0) return null;
    from = i + form.length;
  }
  return { start: i, end: i + form.length };
}

/**
 * The text of the passage an occurrence is in, with the position of the form: the diplomatic text if the form is in it,
 * else the normalized text, else (the form is in neither, or there is none) whichever exists, with no position.
 * @param {TextIndex} index  `buildTextIndex`.
 * @param {FormOccurrence} o
 * @returns {{kind: 'diplomatic' | 'normalized', urn: string, text: string, at: {start: number, end: number} | null} | null}  Null if the release has no such text.
 */
export function textOf(index, o) {
  const key = textKey(o.urn);
  const e = key ? index.get(key) : undefined;
  if (!e) return null;
  for (const kind of /** @type {const} */ (['diplomatic', 'normalized'])) {
    const t = e[kind];
    if (!t) continue;
    const at = o.form ? locateForm(t.text, o.form, o.n) : null;
    if (at) return { kind, urn: t.urn, text: t.text, at };
  }
  const kind = e.diplomatic ? 'diplomatic' : 'normalized';
  const t = /** @type {TextPiece} */ (e[kind]);
  return { kind, urn: t.urn, text: t.text, at: null };
}

/**
 * A text in pieces for a tooltip, the stretch from `start` to `end` marked.  A long text is cut to about `max`
 * characters around the stretch, with `…` at the cut ends.
 * @param {string} text
 * @param {{start: number, end: number} | null} at
 * @param {number} [max]
 * @returns {{text: string, hit: boolean}[]}
 */
export function partsAround(text, at, max = 400) {
  let from = 0, to = text.length;
  if (text.length > max) {
    const mid = at ? at.start : 0;
    from = Math.max(0, mid - Math.floor(max / 2));
    to = Math.min(text.length, from + max);
    from = Math.max(0, to - max);
  }
  /** @type {{text: string, hit: boolean}[]} */
  const parts = [];
  const push = (/** @type {string} */ s, /** @type {boolean} */ hit) => { if (s) parts.push({ text: s, hit }); };
  if (from > 0) push('…', false);
  if (at && at.start >= from && at.end <= to) {
    push(text.slice(from, at.start), false);
    push(text.slice(at.start, at.end), true);
    push(text.slice(at.end, to), false);
  } else push(text.slice(from, to), false);
  if (to < text.length) push('…', false);
  return parts;
}
