// @ts-check
/**
 * The error counts of the Page summaries of `hmt-mom.html`, for each manuscript with edited text, for `errors-by-ms.html`.
 * The counts are the same as those of the Page summaries; this file is also where `hmt-mom.html` gets the two checks that
 * cover the whole release, limited to the pages of a codex.  Pure functions; no DOM access.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { DSE_URN, dseKey } from './dse.js';
import { codices } from './codices.js';
import { buildTextIndex } from './text-index.js';
import { checkCommentary } from './commentary-check.js';
import { errorPagesByBook } from './scholia-check.js';
import { momProblems } from './mom-problems.js';

/**
 * The findings of the commentary check on some pages: scholia the index of scholia to *Iliad* lines does not name, names it
 * gives that the editions lack, passages on another page, and entries that cannot be resolved.
 * @param {import('./hmt-release.js').HmtRelease} release
 * @param {Map<string, import('./text-index.js').TextIndex>} textIndex
 * @param {Set<string>} pages  Page (surface) URNs.
 */
export function commentaryTotal(release, textIndex, pages) {
  const c = checkCommentary(release, textIndex, pages);
  return c.unindexed.length + c.missing.length + c.offPage.length + c.unresolved.length;
}

/**
 * The errors the DSE check by book lists for some pages: scholia without a DSE record that comment on lines on a page, and
 * DSE records for lines the text lacks, and scholia that DSE records name but the editions lack.  A scholion on lines of several pages counts on each.
 * @param {Map<number, import('./scholia-check.js').BookErrorPage[]>} errorPages  `errorPagesByBook(release)`.
 * @param {Set<string>} pages
 */
export function byBookTotal(errorPages, pages) {
  let total = 0;
  for (const list of errorPages.values()) for (const e of list) if (pages.has(e.page)) total += e.scholia + e.records + e.unknownScholia;
  return total;
}

/**
 * Pages with edited text: those a DSE record puts a passage of the texts of the release on.
 * @param {import('./hmt-release.js').HmtRelease} release
 * @returns {Set<string>}  Page (surface) URNs.
 */
export function editedPages(release) {
  const have = new Set(release.ctsData().map(p => dseKey(p.urn)).filter(Boolean));
  /** @type {Set<string>} */ const surfaces = new Set();
  for (const r of release.relationSets().find(s => s.urn === DSE_URN)?.rows ?? []) {
    const sf = (r.surface ?? '').trim();
    if (sf && have.has(dseKey(r.passage ?? '') ?? '')) surfaces.add(sf);
  }
  return surfaces;
}

/**
 * Codices with edited text: at least one of their pages has edited text.
 * @param {import('./hmt-release.js').HmtRelease} release
 */
export function editedCodices(release) {
  const surfaces = editedPages(release);
  return codices(release).filter(c => c.pages.some(p => surfaces.has(p.urn)));
}

/**
 * @typedef {Object} MsErrors
 * @property {string} urn          Collection URN of the codex.
 * @property {string} label
 * @property {number} pages        Pages of the codex.
 * @property {number} editedPages  Pages of the codex with edited text.
 * @property {number} lightTable   Problems on its pages, as the light table of `hmt-mom-viz.html` badges them.
 * @property {number} charset      Occurrences of invalid characters in the texts on its pages.
 * @property {number} commentary   Findings of the commentary check on its pages.
 * @property {number} byBook       Errors of the DSE check by book on its pages.
 */

/**
 * The counts for each manuscript with edited text, in the order of the codices of the release.
 * @param {import('./hmt-release.js').HmtRelease} release
 * @returns {MsErrors[]}
 */
export function errorsByMs(release) {
  const withText = editedPages(release);
  const edited = codices(release).filter(c => c.pages.some(p => withText.has(p.urn)));
  if (!edited.length) return [];
  const textIndex = buildTextIndex(release);
  const problems = new Map(momProblems(release).map(c => [c.urn, c]));
  const errorPages = errorPagesByBook(release);
  return edited.map(c => {
    const pages = new Set(c.pages.map(p => p.urn));
    const pr = problems.get(c.urn);
    let lightTable = 0, charset = 0;
    for (const p of c.pages) { const f = pr?.byPage.get(p.urn); if (f) { lightTable += f.total; charset += f.invalidChars; } }
    return { urn: c.urn, label: c.label, pages: c.pages.length, editedPages: c.pages.filter(p => withText.has(p.urn)).length, lightTable, charset,
      commentary: commentaryTotal(release, textIndex, pages), byBook: byBookTotal(errorPages, pages) };
  });
}
