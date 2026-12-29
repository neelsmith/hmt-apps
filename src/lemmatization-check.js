// @ts-check
/**
 * Check the lemmata of the HMT lemmatization against the lexicon: which lemmata have no article in the Liddell-Scott-Jones lexicon
 * (the lemma of an article is made as `hmtlex.html` makes it, see `lsj-lexicon.js`), with the forms attested for each and where each
 * form occurs.  Lemmata and lemma forms of articles are compared ignoring case and diacritics (`fold`).
 * Pure functions; no DOM access.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { fold } from './stringsearch.js';
import { sectionOf } from './propernames.js';
import { occurrenceOf } from './lemmata.js';

/** The texts the check can cover: every text, or only the Iliad. */
export const SCOPES = /** @type {const} */ (['all', 'iliad']);

/**
 * The folded lemmata of the articles of a lexicon.
 * @param {{folded: string}[]} entries  As read by `parseLexicon`.
 * @returns {Set<string>}
 */
export function lexiconLemmata(entries) {
  const s = new Set(entries.map(e => e.folded));
  s.delete('');
  return s;
}

/**
 * For each token-level version of the lemmatization data, is it a text in scope?
 * @param {import('./lemmata.js').LemmaData} d
 * @param {'all' | 'iliad'} scope
 * @returns {boolean[]}
 */
export function versionsInScope(d, scope) {
  return d.versions.map(v => scope === 'all' || sectionOf(v.replace(/-tokens(?=:$)/, '') + '1') === 'iliad');
}

/**
 * @typedef {Object} FormInfo  One written form of a lemma.
 * @property {string} form
 * @property {string} folded
 * @property {number[]} tokens   Indices of its tokens in the lemma entry.
 * @property {number} passages   Distinct passages (of a text) it occurs in.
 */

/**
 * @typedef {Object} MissingLemma  A lemma of the lemmatization with no article in the lexicon.
 * @property {import('./lemmata.js').LemmaEntry} entry
 * @property {string} lemma
 * @property {string} folded
 * @property {number} tokens     Tokens in scope.
 * @property {number} passages   Distinct passages in scope.
 * @property {FormInfo[]} forms  Alphabetical (by folded form, then as written).
 */

/**
 * The lemmata that have no article in the lexicon, counting only the texts in scope (a lemma with no token in scope is not listed).
 * Alphabetical by folded lemma.
 * @param {import('./lemmata.js').LemmaData} d
 * @param {Set<string>} lexicon  Folded lemmata of the articles, from `lexiconLemmata`.
 * @param {'all' | 'iliad'} [scope]
 * @returns {MissingLemma[]}
 */
export function missingLemmata(d, lexicon, scope = 'all') {
  const inScope = versionsInScope(d, scope);
  /** @type {MissingLemma[]} */ const out = [];
  for (const e of d.list) {
    if (lexicon.has(e.folded)) continue;
    /** @type {Map<string, FormInfo>} */ const forms = new Map();
    /** @type {Set<string>} */ const all = new Set();
    /** @type {Map<string, Set<string>>} */ const seen = new Map();
    let tokens = 0;
    for (let i = 0; i < e.v.length; i++) {
      if (!inScope[e.v[i]]) continue;
      tokens++;
      const form = e.t[i];
      let f = forms.get(form);
      if (!f) { f = { form, folded: fold(form), tokens: [], passages: 0 }; forms.set(form, f); seen.set(form, new Set()); }
      f.tokens.push(i);
      const p = `${e.v[i]}|${e.pr[i]}`;
      all.add(p);
      /** @type {Set<string>} */ (seen.get(form)).add(p);
    }
    if (!tokens) continue;
    for (const f of forms.values()) f.passages = /** @type {Set<string>} */ (seen.get(f.form)).size;
    out.push({ entry: e, lemma: e.lemma, folded: e.folded, tokens, passages: all.size, forms: [...forms.values()].sort(compareForms) });
  }
  return out;
}

/** @param {{folded: string, form?: string, lemma?: string}} a @param {{folded: string, form?: string, lemma?: string}} b */
function alphabetical(a, b) {
  if (a.folded !== b.folded) return a.folded < b.folded ? -1 : 1;
  const x = a.form ?? a.lemma ?? '', y = b.form ?? b.lemma ?? '';
  return x < y ? -1 : x > y ? 1 : 0;
}
/** @param {FormInfo} a @param {FormInfo} b */
const compareForms = (a, b) => alphabetical(a, b);

/**
 * Order lemmata or forms: alphabetically (ignoring case and diacritics), or by the number of passages, most first (then alphabetical).
 * @template {{folded: string, passages: number, form?: string, lemma?: string}} T
 * @param {T[]} items
 * @param {'alpha' | 'count'} by
 * @returns {T[]}  A new array.
 */
export function orderBy(items, by) {
  return [...items].sort(by === 'count' ? (a, b) => b.passages - a.passages || alphabetical(a, b) : alphabetical);
}

/**
 * The occurrences of a form, in the order of the data.
 * @param {import('./lemmata.js').LemmaData} d
 * @param {MissingLemma} m
 * @param {FormInfo} f
 */
export function formOccurrences(d, m, f) {
  return f.tokens.map(i => occurrenceOf(d, m.entry, i));
}
