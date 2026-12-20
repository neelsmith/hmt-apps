// @ts-check
/**
 * Everything the MOM checks find, by manuscript page, for the light table of `hmt-mom-viz.html`.  A page is charged with the sum of
 *
 *  - the DSE inconsistencies of `dsecheck-viz.html` (`dse`: `unknownScholia` + `missingScholia`, see `pageProblems`);
 *  - DSE records for *Iliad* lines that the text lacks (`unknownLines`), which the DSE check by book also lists;
 *  - problems of the commentary index (`commentary`), as in `commentary-check.html`, charged to the page of the scholion's own DSE records
 *    (every page, if there are several): scholia the index does not name (`unindexed`), index entries for scholia the editions lack
 *    (`missingIndexed`), scholia indexed to an *Iliad* passage that is not on any of the scholion's pages (`offPage`), and entries whose *Iliad*
 *    passage cannot be found (`unresolved`).  Index entries of a scholion with no DSE record cannot be placed on a page and are not counted;
 *  - invalid characters (`invalidChars`): occurrences, in the diplomatic and normalized texts of the passages the DSE puts on the page,
 *    of characters outside the valid set (`valid-chars.js`).  A character invalid in both editions counts in each.
 *
 * `total` is the sum.  Pure functions; no DOM access.  Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { pageProblems } from './page-problems.js';
import { unknownLinesByPage } from './scholia-check.js';
import { checkCommentary } from './commentary-check.js';
import { buildTextIndex } from './text-index.js';
import { isValidChar } from './charusage.js';
import { DSE_URN, dseKey } from './dse.js';

/**
 * @typedef {Object} MomPageProblems
 * @property {number} records         DSE records naming the page.
 * @property {number} unknownScholia  DSE records for a scholion the editions lack.
 * @property {number} missingScholia  Scholia of the editions no DSE record names.
 * @property {number} unindexed       Scholia on the page that the commentary index does not name.
 * @property {number} offPage         Scholia on the page indexed to an *Iliad* passage that is on another page.
 * @property {number} unresolved      Index entries of scholia on the page whose *Iliad* passage cannot be found in the text.
 * @property {number} missingIndexed  Index entries of scholia on the page that the editions lack.
 * @property {number} unknownLines    DSE records on the page for *Iliad* lines the text lacks.
 * @property {number} invalidChars    Invalid characters in the texts on the page.
 * @property {number} dse             `unknownScholia + missingScholia`.
 * @property {number} commentary      `unindexed + offPage + unresolved + missingIndexed`.
 * @property {number} total
 */

/**
 * @typedef {Object} MomCodexProblems
 * @property {string} urn
 * @property {string} label
 * @property {import('./codices.js').CodexPage[]} pages
 * @property {Map<string, MomPageProblems>} byPage   Every page of the codex.
 * @property {number} total                          Sum over the pages.
 * @property {number} pagesWithProblems
 */

/**
 * Number of characters of a text that are not valid. @param {string} text
 */
export function countInvalid(text) {
  let n = 0;
  for (const ch of text) if (!isValidChar(/** @type {number} */ (ch.codePointAt(0)))) n++;
  return n;
}

/**
 * @param {import('./hmt-release.js').HmtRelease} release
 * @returns {MomCodexProblems[]}  Every codex with at least one page, in the order of `codices`.
 */
export function momProblems(release) {
  const base = pageProblems(release);
  const dseRows = release.relationSets().find(r => r.urn === DSE_URN)?.rows ?? [];

  // pages of each passage, and the passages of each page (DSE keys)
  /** @type {Map<string, Set<string>>} */
  const pagesOf = new Map();
  for (const r of dseRows) {
    const k = dseKey(r.passage ?? ''), sf = (r.surface ?? '').trim();
    if (!k || !sf) continue;
    const s = pagesOf.get(k) ?? new Set();
    s.add(sf);
    pagesOf.set(k, s);
  }

  /** @type {Map<string, number>} */ const unindexed = new Map(), offPage = new Map(), invalid = new Map(), unresolved = new Map(), missingIndexed = new Map();
  const unknownLines = unknownLinesByPage(release);
  /** @param {Map<string, number>} m @param {string} group @param {string} ref */
  const charge = (m, group, ref) => {
    for (const sf of pagesOf.get(dseKey(`${group}${ref}`) ?? '') ?? []) m.set(sf, (m.get(sf) ?? 0) + 1);
  };
  const cc = checkCommentary(release, buildTextIndex(release));
  for (const f of cc.unindexed) charge(unindexed, f.group, f.ref);
  for (const f of cc.offPage) charge(offPage, f.group, f.ref);
  for (const f of cc.unresolved) charge(unresolved, f.group, f.ref);
  for (const f of cc.missing) charge(missingIndexed, f.group, f.ref);

  for (const p of release.ctsData()) {
    const n = countInvalid(p.text);
    if (!n) continue;
    const k = dseKey(p.urn);
    for (const sf of (k && pagesOf.get(k)) || []) invalid.set(sf, (invalid.get(sf) ?? 0) + n);
  }

  return base.map(c => {
    /** @type {Map<string, MomPageProblems>} */
    const byPage = new Map();
    let total = 0, pagesWithProblems = 0;
    for (const p of c.pages) {
      const b = /** @type {import('./page-problems.js').PageProblems} */ (c.byPage.get(p.urn));
      const u = unindexed.get(p.urn) ?? 0, o = offPage.get(p.urn) ?? 0, inv = invalid.get(p.urn) ?? 0;
      const ur = unresolved.get(p.urn) ?? 0, mi = missingIndexed.get(p.urn) ?? 0, ul = unknownLines.get(p.urn) ?? 0;
      const t = b.total + u + o + ur + mi + ul + inv;
      byPage.set(p.urn, {
        records: b.records, unknownScholia: b.unknownScholia, missingScholia: b.missingScholia,
        unindexed: u, offPage: o, unresolved: ur, missingIndexed: mi, unknownLines: ul, invalidChars: inv, dse: b.total, commentary: u + o + ur + mi, total: t,
      });
      total += t;
      if (t) pagesWithProblems++;
    }
    return { urn: c.urn, label: c.label, pages: c.pages, byPage, total, pagesWithProblems };
  });
}
