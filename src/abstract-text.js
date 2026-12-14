// @ts-check
/**
 * Logic for the abstract-text app: the texts of a manuscript, passages of a text without regard to manuscript pages,
 * moving by a number of passages, and the *Iliad* lines a scholion comments on.  Pure functions; no DOM access.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { ctsVersionOf, collectionOfObject } from './hmt-release.js';
import { textsOfVersion } from './text-index.js';
import { resolveRange, splitReference } from './iliad-scholia.js';
import { sectionOf } from './propernames.js';

/** @typedef {import('./text-index.js').TextIndex} TextIndex */

/** Version-level URN of any version of the *Iliad*. */
const ABSTRACT_ILIAD = /^urn:cts:[^:]+:tlg0012\.tlg001\.[^.:]+:$/;

/** Is this version URN a version of the *Iliad*?  @param {string} versionUrn */
export function isIliadVersion(versionUrn) { return ABSTRACT_ILIAD.test(versionUrn); }

/**
 * One text of a manuscript, as the menu offers it.
 * @typedef {Object} ManuscriptText
 * @property {string} version  Version-level URN, `urn:cts:greekLit:tlg0012.tlg001.msA:`.
 * @property {string} label    What the menu says: the title of the work, with the version's label when the manuscript has two texts of one title.
 */

/**
 * The texts of each codex that have an online text in the release.  A text belongs to a codex when the DSE puts a passage
 * of it on a page of the codex.  Codices with no such text are left out.  Texts keep the order of the CTS catalog.
 * @param {{urn: string, label: string}[]} codexes
 * @param {Map<string, string[]>} surfacesOf  Passage key (version URN + reference) to the pages it is on (`indexPages`).
 * @param {Map<string, TextIndex>} textIndex
 * @param {{urn: string, workTitle: string, versionLabel: string}[]} catalog  `release.ctsCatalog()`.
 * @returns {{codex: {urn: string, label: string}, texts: ManuscriptText[]}[]}
 */
export function codexTexts(codexes, surfacesOf, textIndex, catalog) {
  /** @type {Map<string, Set<string>>} */
  const versionsOf = new Map();
  for (const [key, surfaces] of surfacesOf) {
    const m = /^(urn:cts:[^:]+:[^:]+:)/.exec(key);
    if (!m) continue;
    const version = ctsVersionOf(m[1]);
    for (const s of surfaces) {
      const codex = collectionOfObject(s);
      if (!codex) continue;
      let set = versionsOf.get(codex);
      if (!set) { set = new Set(); versionsOf.set(codex, set); }
      set.add(version);
    }
  }
  const out = [];
  for (const codex of codexes) {
    const have = versionsOf.get(codex.urn);
    if (!have) continue;
    const entries = catalog.filter(c => have.has(c.urn) && textsOfVersion(textIndex, c.urn).length > 0);
    const titles = entries.map(c => c.workTitle || c.urn);
    const texts = entries.map((c, i) => ({
      version: c.urn,
      label: titles.filter(t => t === titles[i]).length > 1 && c.versionLabel ? `${titles[i]} — ${c.versionLabel}` : titles[i],
    }));
    if (texts.length) out.push({ codex: { urn: codex.urn, label: codex.label }, texts });
  }
  return out;
}

/**
 * The passages of a text as the reader cites them.  Most texts have one unit per reference.  The scholia, stored as
 * `book.scholion.lemma` and `book.scholion.comment`, have one per scholion (`book.scholion`), with both parts.
 * @typedef {Object} Units
 * @property {string} urn          Work-component URN of the text, ending in ":".
 * @property {string[]} refs       The references of the units, in the order of the text.
 * @property {Map<string, number>} pos
 * @property {{i: number, part: string}[][]} parts  Per unit: positions in the text, with the name of the part (`lemma`, `comment` or "").
 * @property {string[]} texts      Unused (the text is read from the text index when shown); here so that units can be used as a text index.
 */

/**
 * @param {TextIndex} text
 * @returns {Units}
 */
export function textUnits(text) {
  const grouped = text.refs.length > 0 && sectionOf(ctsVersionOf(text.urn) + text.refs[0]) === 'scholia';
  /** @type {string[]} */ const refs = [];
  /** @type {Map<string, number>} */ const pos = new Map();
  /** @type {{i: number, part: string}[][]} */ const parts = [];
  text.refs.forEach((full, i) => {
    let ref = full, part = '';
    if (grouped) {
      const m = /^(.*)\.(lemma|comment)$/.exec(full);
      if (m) { ref = m[1]; part = m[2]; }
    }
    let at = pos.get(ref);
    if (at === undefined) { at = refs.length; pos.set(ref, at); refs.push(ref); parts.push([]); }
    parts[at].push({ i, part });
  });
  return { urn: text.urn, refs, pos, parts, texts: [] };
}

/**
 * The text of a unit: its parts (a scholion has `lemma` and `comment`; other passages one part with no name).
 * @param {TextIndex} text
 * @param {Units} units
 * @param {number} u
 * @returns {{part: string, text: string}[]}
 */
export function unitText(text, units, u) {
  return units.parts[u].map(p => ({ part: p.part, text: text.texts[p.i] }));
}

/** First and last unit that is the reference or lies under it (`9.387` holds `9.387.1`).  @param {Units} units @param {string} x */
function underRef(units, x) {
  let first = -1, last = -1;
  for (let i = 0; i < units.refs.length; i++) {
    const r = units.refs[i];
    if (r === x || r.startsWith(x + '.')) { if (first < 0) first = i; last = i; }
  }
  return first < 0 ? null : { first, last };
}

/**
 * Resolve a reference to positions among the units.  A reference is a passage (`1.5`), a range (`1.1-1.10`, `1.1-10`),
 * a whole book (`1`), or any part of the reference scheme that more than one passage lies under (`9.387`, the poem 387
 * of book 9 of the Anthology), also at the ends of a range.  Both ends are inclusive.
 * @param {Units} units
 * @param {string} input
 * @returns {{start: number, end: number} | {error: string}}
 */
export function resolveUnits(units, input) {
  const direct = resolveRange(/** @type {any} */ (units), input);
  if (!('error' in direct)) return direct;
  const [a, b] = splitReference(input);
  if (!a) return direct;
  const first = underRef(units, a);
  if (!first) return direct;
  if (b === undefined) return { start: first.first, end: first.last };
  const dot = a.lastIndexOf('.');
  const candidates = [b, ...(dot >= 0 && !b.includes('.') ? [a.slice(0, dot + 1) + b] : [])];
  for (const c of candidates) {
    const last = underRef(units, c);
    if (last && last.last >= first.first) return { start: first.first, end: last.last };
  }
  return { error: candidates.some(c => underRef(units, c)) ? 'The range ends before it starts.' : `Passage ${b} is not in this text.` };
}

/**
 * The reference that names a range of units: the reference of one, or `first-last`.
 * @param {Units} units
 * @param {{start: number, end: number}} range
 */
export function rangeRef(units, range) {
  const a = units.refs[range.start], b = units.refs[range.end];
  return a === b ? a : `${a}-${b}`;
}

/**
 * The range a step before or after another: the next `step` units, or the `step` before.  The last range may be shorter than
 * the step; nothing after the last unit or before the first gives null.
 * @param {Units} units
 * @param {{start: number, end: number}} range
 * @param {1 | -1} dir
 * @param {number} step  How many units to move by (the number shown when the reader chose the passage).
 * @returns {{start: number, end: number} | null}
 */
export function shiftRange(units, range, dir, step) {
  const last = units.refs.length - 1;
  const n = Math.max(1, step);
  if (dir > 0) {
    const start = range.end + 1;
    return start > last ? null : { start, end: Math.min(last, start + n - 1) };
  }
  const end = range.start - 1;
  return end < 0 ? null : { start: Math.max(0, end - n + 1), end };
}

/**
 * Suggested references for a text, for the example buttons: its first passage, its first ten passages, and the first of its
 * books (or other top-level division).
 * @param {Units} units
 * @returns {{one: string, range: string, book: string}}
 */
export function exampleRefs(units) {
  if (!units.refs.length) return { one: '', range: '', book: '' };
  const first = units.refs[0];
  const lastOfTen = units.refs[Math.min(9, units.refs.length - 1)];
  const top = first.split('.')[0];
  return { one: first, range: first === lastOfTen ? first : `${first}-${lastOfTen}`, book: top !== first ? top : '' };
}

/**
 * The scholia on each unit of a range of an *Iliad* text: for each position the distinct scholia whose commentary relation
 * (as positions in the same text, `commentarySpans`) covers it.
 * @param {{scholion: string, start: number, end: number}[]} spans
 * @param {{start: number, end: number}} range
 * @returns {Map<number, string[]>}
 */
export function scholiaOnRange(spans, range) {
  /** @type {Map<number, Set<string>>} */
  const by = new Map();
  for (const sp of spans) {
    if (sp.end < range.start || sp.start > range.end) continue;
    for (let i = Math.max(sp.start, range.start); i <= Math.min(sp.end, range.end); i++) {
      let s = by.get(i);
      if (!s) { s = new Set(); by.set(i, s); }
      s.add(sp.scholion);
    }
  }
  return new Map([...by].map(([i, s]) => [i, [...s]]));
}

/**
 * The passages each scholion is indexed to, from the commentary index.
 * @param {{scholion: string, target: string}[]} pairs
 * @returns {Map<string, string[]>}  Scholion (version URN + `book.scholion`) to the target URNs, in the order of the index.
 */
export function commentaryTargets(pairs) {
  /** @type {Map<string, string[]>} */
  const map = new Map();
  for (const p of pairs) {
    const key = p.scholion.trim();
    const list = map.get(key) ?? [];
    if (!list.includes(p.target)) list.push(p.target);
    map.set(key, list);
  }
  return map;
}

/**
 * The lines a commentary target names, in the text of the version it names (of the kind asked for if the version has it).
 * A target that names no line of an online text gives a reason instead.
 * @param {string} target  e.g. `urn:cts:greekLit:tlg0012.tlg001.msA:1.5-1.8` or `…:1.5@word`.
 * @param {Map<string, TextIndex>} textIndex
 * @param {string} kind
 * @returns {{version: string, ref: string, sub: string, text: TextIndex, start: number, end: number} | {version: string, ref: string, error: string}}
 */
export function resolveTarget(target, textIndex, kind) {
  const m = /^(urn:cts:[^:]+:[^:]+:)(.*)$/.exec(target.trim());
  if (!m) return { version: '', ref: target, error: 'not a CTS URN' };
  const version = ctsVersionOf(m[1]);
  const at = m[2].indexOf('@');
  const ref = (at < 0 ? m[2] : m[2].slice(0, at)).trim();
  const sub = at < 0 ? '' : m[2].slice(at + 1);
  const texts = textsOfVersion(textIndex, version);
  const pick = texts.find(t => t.kind === kind) ?? texts[0];
  const text = pick && textIndex.get(pick.urn);
  if (!text) return { version, ref, error: 'no online text' };
  const r = resolveRange(text, ref, { allowBook: false });
  if ('error' in r) return { version, ref, error: r.error };
  return { version, ref, sub, text, start: r.start, end: r.end };
}
