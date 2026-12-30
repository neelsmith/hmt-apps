// @ts-check
/**
 * Scholia of the editions that no DSE record names, grouped by the book of the *Iliad* they comment on.
 *
 * The scholia without a DSE record are those `checkDse` finds missing in a scholia version (`tlg5026.<ms>.<hmt>`);
 * the book comes from the index of scholia to *Iliad* passages (the commentary model, see `commentaryPairs`), not from
 * the scholion's own number: a scholion commenting on 1.62 is under book 1 whatever it is called.  A scholion that
 * comments on passages of several books is listed under each; one the index does not place (no entry, or only an
 * entry like `13.UNKNOWN`) is under book 0, "no book".  Pure functions; no DOM access.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { ctsVersionOf } from './hmt-release.js';
import { checkDse } from './dse-check.js';
import { commentaryPairs } from './iliad-scholia.js';
import { DSE_URN, dseKey, passageKind } from './dse.js';
import { codices } from './codices.js';

/** Books of the *Iliad*. */
export const SCH_BOOKS = 24;

const SCH_VERSION = /^urn:cts:[^:]+:tlg5026\.[^.:]+\.[^.:]+:$/;
const SCH_SPLIT = /^(urn:cts:[^:]+:[^:]+:)(.*)$/;

/**
 * @typedef {Object} MissingScholion
 * @property {string} version   Version URN of the scholia, e.g. `urn:cts:greekLit:tlg5026.msA.hmt:`.
 * @property {string} label     Label of that version.
 * @property {string} ref       Reference of the scholion, e.g. `1.27` (lemma and comment are one scholion).
 * @property {string} urn       `version` + `ref`.
 * @property {string[]} comments  The *Iliad* passages it comments on, as the index gives them (references only, e.g. `1.8`).
 * @property {string[]} targets   The same passages with their edition (`urn:cts:greekLit:tlg0012.tlg001.msA:1.8`), to match DSE records.
 * @property {string} text      The text shown first.
 * @property {{exemplar: string, text: string}[]} texts   The text of every exemplar.
 */

/**
 * @typedef {Object} ScholiaBook
 * @property {number} book      1 to 24, or 0 for scholia the index does not place in a book.
 * @property {MissingScholion[]} scholia   In the order of the editions (by version, then text order).
 */

/**
 * @typedef {Object} ScholiaCheck
 * @property {boolean} dse        The release has the DSE relation set.
 * @property {boolean} commentary The release has a commentary index.
 * @property {number} versions    Scholia versions in the editions.
 * @property {number} passages    Scholia in those versions.
 * @property {number} missing     Scholia no DSE record names.
 * @property {ScholiaBook[]} books  Book 1 to 24, then book 0 if any scholion has none; every book is there, empty or not.
 */

/**
 * Book (1 to 24) of an *Iliad* passage reference such as `13.4`, or 0 if it names none.  `13.UNKNOWN` is in book 13;
 * `UNKNOWN` and `25.1` are in none.
 * @param {string} ref
 */
export function bookOfRef(ref) {
  const m = /^(\d+)\./.exec(ref.trim());
  const n = m ? Number(m[1]) : 0;
  return n >= 1 && n <= SCH_BOOKS ? n : 0;
}

/**
 * A DSE record for a scholion that is not in the text editions.
 * @typedef {Object} UnknownScholion
 * @property {string} version   Version URN of the scholia.
 * @property {string} label
 * @property {string} ref       Reference of the scholion, e.g. `1.10` (its lemma and comment records are one scholion).
 * @property {string} surface   The page the records put it on ("" if none).
 * @property {{passage: string, imageroi: string, row: number}[]} records  The DSE records, as written (`row` is the position in the DSE, from 1).
 */

/**
 * The scholia of the editions with no DSE record, with the *Iliad* passages each comments on.
 * @param {import('./hmt-release.js').HmtRelease} release
 */
function missingScholia(release) {
  const check = checkDse(release);
  const pairs = commentaryPairs(release);

  /** @type {Map<string, string[]>} scholion URN (version + ref) to the *Iliad* references it comments on */
  const commentsOn = new Map();
  /** @type {Map<string, string[]>} the same, with the edition of the *Iliad* */
  const targetsOf = new Map();
  for (const p of pairs) {
    const s = SCH_SPLIT.exec(p.scholion.replace(/@.*$/, ''));
    const t = SCH_SPLIT.exec(p.target.replace(/@.*$/, ''));
    if (!s || !t) continue;
    const version = ctsVersionOf(s[1]);
    if (!version) continue;
    const key = version + s[2].replace(/\.(lemma|comment)$/, '');
    const list = commentsOn.get(key) ?? [];
    if (!list.includes(t[2])) list.push(t[2]);
    commentsOn.set(key, list);
    const tv = ctsVersionOf(t[1]);
    const full = targetsOf.get(key) ?? [];
    if (tv && !full.includes(tv + t[2])) full.push(tv + t[2]);
    targetsOf.set(key, full);
  }

  /** @type {MissingScholion[]} */
  const list = [];
  let versions = 0, passages = 0;
  for (const v of check.versions) {
    if (!SCH_VERSION.test(v.version) || !v.hasText) continue;
    versions++;
    passages += v.passages;
    for (const m of v.missing) {
      const urn = v.version + m.ref;
      list.push({ version: v.version, label: v.label, ref: m.ref, urn, comments: commentsOn.get(urn) ?? [], targets: targetsOf.get(urn) ?? [], text: m.text, texts: m.texts });
    }
  }
  /** @type {UnknownScholion[]} */
  const unknown = [];
  for (const v of check.versions) {
    if (!SCH_VERSION.test(v.version) || !v.hasText) continue;
    for (const u of v.unknown) {
      const ref = u.ref.replace(/\.(lemma|comment)$/, '');
      let e = unknown.find(x => x.version === v.version && x.ref === ref && x.surface === u.surface);
      if (!e) { e = { version: v.version, label: v.label, ref, surface: u.surface, records: [] }; unknown.push(e); }
      e.records.push({ passage: u.passage, imageroi: u.imageroi, row: u.row });
    }
  }
  return { dse: check.found, commentary: pairs.length > 0, versions, passages, list, unknown, check };
}

/**
 * @param {import('./hmt-release.js').HmtRelease} release
 * @returns {ScholiaCheck}
 */
export function scholiaMissingByBook(release) {
  const found = missingScholia(release);

  /** @type {ScholiaBook[]} */
  const books = Array.from({ length: SCH_BOOKS + 1 }, (_, i) => ({ book: i === SCH_BOOKS ? 0 : i + 1, scholia: [] }));
  const slot = (/** @type {number} */ b) => books[b === 0 ? SCH_BOOKS : b - 1];
  for (const s of found.list) {
    const inBooks = [...new Set(s.comments.map(bookOfRef).filter(b => b > 0))];
    for (const b of inBooks.length ? inBooks : [0]) slot(b).scholia.push(s);
  }
  if (!books[SCH_BOOKS].scholia.length) books.pop();
  return { dse: found.dse, commentary: found.commentary, versions: found.versions, passages: found.passages, missing: found.list.length, books };
}

/**
 * The manuscript each version of scholia belongs to, as the collection URN of a codex of the release.  A version belongs to the codex
 * whose pages the DSE records for its passages are on (the commonest, if there are several); a version with no DSE record belongs to the
 * codex whose id begins its siglum (`msAint` in `urn:cts:greekLit:tlg5026.msAint.hmt:` is in `msA`; the longest id wins); otherwise it belongs to none.
 * @param {import('./hmt-release.js').HmtRelease} release
 * @returns {Map<string, string>}  Version URN to codex URN; versions with no manuscript are absent.
 */
export function codexOfScholiaVersions(release) {
  const list = codices(release);
  /** @type {Map<string, string>} */ const codexOfPage = new Map();
  for (const c of list) for (const p of c.pages) codexOfPage.set(p.urn, c.urn);
  /** @type {Map<string, Map<string, number>>} */ const votes = new Map();
  for (const r of release.relationSets().find(x => x.urn === DSE_URN)?.rows ?? []) {
    const v = ctsVersionOf((r.passage ?? '').trim());
    const codex = codexOfPage.get((r.surface ?? '').trim());
    if (!v || !codex || !SCH_VERSION.test(v)) continue;
    const m = votes.get(v) ?? new Map();
    m.set(codex, (m.get(codex) ?? 0) + 1);
    votes.set(v, m);
  }
  const idOf = (/** @type {string} */ urn) => (urn.split(':')[3] ?? '').split('.')[0].replace(/pages$/, '');
  /** @type {Map<string, string>} */ const out = new Map();
  const versions = new Set(release.ctsCatalog().map(c => ctsVersionOf(c.urn) ?? c.urn).filter(v => SCH_VERSION.test(v)));
  for (const v of versions) {
    const m = votes.get(v);
    if (m) { out.set(v, [...m].sort((a, b) => b[1] - a[1])[0][0]); continue; }
    const siglum = /^urn:cts:[^:]+:tlg5026\.([^.:]+)\./.exec(v)?.[1] ?? '';
    const best = list.filter(c => idOf(c.urn) && siglum.startsWith(idOf(c.urn))).sort((a, b) => idOf(b.urn).length - idOf(a.urn).length)[0];
    if (best) out.set(v, best.urn);
  }
  return out;
}

/**
 * The result of `scholiaMissingByBook` limited to the scholia of one manuscript.  The book buttons keep all of books 1 to 24; the "no book"
 * entry stays only if some scholion of the manuscript has it.
 * @param {ReturnType<typeof scholiaMissingByBook>} check
 * @param {Map<string, string>} codexOf  From `codexOfScholiaVersions`.
 * @param {string} codex  Codex URN; "" for all manuscripts (the check as it is).
 */
export function limitToCodex(check, codex, codexOf) {
  if (!codex) return check;
  const books = check.books.map(b => ({ book: b.book, scholia: b.scholia.filter(s => codexOf.get(s.version) === codex) }));
  if (books.length && books[books.length - 1].book === 0 && !books[books.length - 1].scholia.length) books.pop();
  const urns = new Set(books.flatMap(b => b.scholia.map(s => s.urn)));
  const versions = new Set([...urns].map(u => u.slice(0, u.lastIndexOf(':') + 1)));
  return { ...check, books, missing: urns.size, versions: versions.size };
}

/**
 * Where the DSE puts *Iliad* lines, and the codex pages.
 * @param {import('./hmt-release.js').HmtRelease} release
 */
function pageIndex(release) {
  /** @type {Map<string, Set<string>>} Iliad passage key (edition + reference) to surfaces */
  const surfaces = new Map();
  const add = (/** @type {string} */ k, /** @type {string} */ surface) => {
    const set = surfaces.get(k) ?? new Set();
    set.add(surface);
    surfaces.set(k, set);
  };
  const set = release.relationSets().find(r => r.urn === DSE_URN);
  for (const row of set?.rows ?? []) {
    const surface = (row.surface ?? '').trim();
    if (!surface || !row.passage || passageKind(row.passage) !== 'iliad') continue;
    const key = dseKey(row.passage);
    if (!key) continue;
    add(key, surface);
  }

  /** Surfaces of an Iliad passage such as `...msA:1.62` or `...msA:1.5-1.7` (both ends of a range). @param {string} target */
  const pagesOf = target => {
    const out = new Set();
    const m = /^(urn:cts:[^:]+:[^:]+:)(.*)$/.exec(target);
    if (!m) return out;
    for (const end of m[2].split(/[-‐-―]/)) {
      for (const s of surfaces.get(m[1] + end.trim()) ?? []) out.add(s);
    }
    return out;
  };

  // codex order of the pages, and their labels
  /** @type {Map<string, {order: number, label: string, codex: string, codexUrn: string}>} */
  const known = new Map();
  let order = 0;
  for (const codex of codices(release)) for (const p of codex.pages) known.set(p.urn, { order: order++, label: p.short, codex: codex.label, codexUrn: codex.urn });
  const labelOf = (/** @type {string} */ urn) => known.get(urn)?.label ?? urn.slice(urn.lastIndexOf(':') + 1);
  return { surfaces, pagesOf, known, labelOf };
}

/**
 * @typedef {Object} ScholiaPage
 * @property {string} page    Surface URN, e.g. `urn:cite2:hmt:msA.v1:12r`; "" for scholia whose *Iliad* line has no DSE record.
 * @property {string} label   Short label, e.g. `folio 12, recto`; "no page" for "".
 * @property {string} codex   Label of the codex the page is in ("" if none).
 * @property {MissingScholion[]} scholia  Scholia with no DSE record that comment on *Iliad* lines on this page.
 * @property {UnknownScholion[]} unknown   DSE records that put a scholion on this page though it is not in the text editions.
 */

/**
 * @typedef {Object} ScholiaPageCheck
 * @property {boolean} dse
 * @property {boolean} commentary
 * @property {number} versions
 * @property {number} passages
 * @property {number} missing     Scholia no DSE record names.
 * @property {number} unknown    DSE records for scholia that are not in the text editions.
 * @property {number} iliadLines  *Iliad* lines the DSE places on a page.
 * @property {ScholiaPage[]} pages  Only pages that have either kind of finding, in codex order; then the "no page" entry if any.
 */

/**
 * The scholia no DSE record names, grouped by the manuscript page of the *Iliad* line each comments on.  The page of a
 * line is the surface of the DSE record for that line, in the same edition of the *Iliad* as the index names.  A scholion on lines of several pages is listed under each; a scholion none of
 * whose lines has a DSE record is under the entry with `page` "".  Each page also lists the DSE records that put a
 * scholion on it though the scholion is not in the text editions.
 * @param {import('./hmt-release.js').HmtRelease} release
 * @returns {ScholiaPageCheck}
 */
export function scholiaMissingByPage(release) {
  const found = missingScholia(release);

  const { surfaces, pagesOf, known, labelOf } = pageIndex(release);

  /** @type {Map<string, {scholia: MissingScholion[], unknown: UnknownScholion[]}>} */
  const byPage = new Map();
  const slot = (/** @type {string} */ p) => {
    let e = byPage.get(p);
    if (!e) { e = { scholia: [], unknown: [] }; byPage.set(p, e); }
    return e;
  };
  for (const s of found.list) {
    const pages = new Set();
    for (const c of s.targets) for (const p of pagesOf(c)) pages.add(p);
    for (const p of pages.size ? pages : new Set([''])) slot(p).scholia.push(s);
  }
  for (const u of found.unknown) slot(u.surface).unknown.push(u);
  const urns = [...byPage.keys()].filter(Boolean).sort((a, b) => {
    const x = known.get(a)?.order ?? Infinity, y = known.get(b)?.order ?? Infinity;
    return x === y ? a.localeCompare(b, 'en', { numeric: true }) : x - y;
  });
  if (byPage.has('')) urns.push('');
  const iliadLines = surfaces.size;
  return {
    dse: found.dse, commentary: found.commentary, versions: found.versions, passages: found.passages,
    missing: found.list.length, unknown: found.unknown.length, iliadLines,
    pages: urns.map(u => ({ page: u, label: u ? labelOf(u) : 'no page', codex: known.get(u)?.codex ?? '', scholia: /** @type {any} */ (byPage.get(u)).scholia, unknown: /** @type {any} */ (byPage.get(u)).unknown })),
  };
}

/**
 * @typedef {Object} BookErrorPage
 * @property {string} page      Surface URN.
 * @property {string} label     Short label of the page.
 * @property {string} codex     Label of its codex.
 * @property {number} scholia   Scholia no DSE record names that comment on *Iliad* lines of the book that the DSE puts on this page.
 * @property {string} codexUrn  Collection URN of that codex ("" if none).
 * @property {number} records   DSE records on this page for *Iliad* lines of the book that the text does not have.
 * @property {number} unknownScholia  Scholia on this page that DSE records name but the text editions do not have, put in the book of
 *   their own number (the commentary index cannot place a scholion the editions lack).
 */

/**
 * For each book of the *Iliad* (1 to 24), the manuscript pages with errors in that book, in codex order: pages where scholia
 * without a DSE record comment on lines of the book, where DSE records name lines of the book that are not in the text, or where
 * DSE records name scholia of the book that the editions do not have.  Passages and scholia whose reference gives no book are under book 0.
 * @param {import('./hmt-release.js').HmtRelease} release
 * @returns {Map<number, BookErrorPage[]>}  Books (1 to 24, or 0 for "no book") with no such page are absent.
 */
export function errorPagesByBook(release) {
  const found = missingScholia(release);
  const { surfaces, known, labelOf } = pageIndex(release);
  /** @type {Map<number, Map<string, {scholia: Set<string>, records: number, unknownScholia: number}>>} */
  const acc = new Map();
  const slot = (/** @type {number} */ b, /** @type {string} */ page) => {
    let m = acc.get(b);
    if (!m) { m = new Map(); acc.set(b, m); }
    let e = m.get(page);
    if (!e) { e = { scholia: new Set(), records: 0, unknownScholia: 0 }; m.set(page, e); }
    return e;
  };
  for (const sch of found.list) {
    for (const target of sch.targets) {
      const m = SCH_SPLIT.exec(target);
      if (!m) continue;
      for (const end of m[2].split(/[-‐-―]/)) {
        const b = bookOfRef(end);
        if (!b) continue;
        for (const page of surfaces.get(m[1] + end.trim()) ?? []) slot(b, page).scholia.add(sch.urn);
      }
    }
  }
  for (const v of found.check.versions) {
    if (passageKind(v.version) !== 'iliad') continue;
    for (const r of v.unknown) if (r.surface) slot(bookOfRef(r.ref), r.surface).records++;
  }
  for (const u of found.unknown) if (u.surface) slot(bookOfRef(u.ref), u.surface).unknownScholia++;
  /** @type {Map<number, BookErrorPage[]>} */
  const out = new Map();
  for (const [b, pages] of acc) {
    const list = [...pages].map(([page, e]) => ({ page, label: labelOf(page), codex: known.get(page)?.codex ?? '', codexUrn: known.get(page)?.codexUrn ?? '', scholia: e.scholia.size, records: e.records, unknownScholia: e.unknownScholia }));
    list.sort((x, y) => {
      const a = known.get(x.page)?.order ?? Infinity, c = known.get(y.page)?.order ?? Infinity;
      return a === c ? x.page.localeCompare(y.page, 'en', { numeric: true }) : a - c;
    });
    out.set(b, list);
  }
  return out;
}

/**
 * The DSE records on each page for *Iliad* lines that the text editions do not have.
 * @param {import('./hmt-release.js').HmtRelease} release
 * @returns {Map<string, number>}  Surface URN to number of records; pages with none are absent.
 */
export function unknownLinesByPage(release) {
  /** @type {Map<string, number>} */
  const out = new Map();
  for (const v of missingScholia(release).check.versions) {
    if (passageKind(v.version) !== 'iliad') continue;
    for (const r of v.unknown) if (r.surface) out.set(r.surface, (out.get(r.surface) ?? 0) + 1);
  }
  return out;
}
