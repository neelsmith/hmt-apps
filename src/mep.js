// @ts-check
/**
 * Analysis of page layout (mise en page), `mep.html`: choosing the pages of the Venetus A to analyze, and sorting the regions of
 * a page into the *Iliad* text and the main scholia.  Pure functions; no DOM access.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { dseKey, passageKind, parseImageRoi } from './dse.js';
import { collectionOfObject } from './hmt-release.js';

/** The data model of collections of page zones: a bounding rectangle on an image for each page (`Folio`, `ImageRoI`). */
export const PAGEZONES_MODEL = 'urn:cite2:hmt:pagezones.v1:';

/** Collection-level URN of the pages of the Venetus A. */
export const MEP_CODEX = 'urn:cite2:hmt:msA.v1:';

/** Version-level URN of the main scholia of the Venetus A. */
export const MAIN_SCHOLIA = 'urn:cts:greekLit:tlg5026.msA.hmt:';

/**
 * The codex to analyze: the Venetus A.
 * @template {{urn: string, label: string}} C
 * @param {C[]} codices
 * @returns {C | null}
 */
export function venetusA(codices) {
  return codices.find(c => c.urn === MEP_CODEX) ?? codices.find(c => /^Venetus A\b/.test(c.label)) ?? null;
}

/**
 * Is a passage a scholion of the main section of the scholia of the Venetus A (`urn:cts:greekLit:tlg5026.msA.hmt:`)?  The
 * interior, exterior, interlinear and other groups are different versions, so they are not.  A `.lemma` or `.comment` part counts as
 * its scholion.
 * @param {string} passage
 */
export function isMainScholion(passage) {
  const key = dseKey(passage);
  return key !== null && key.startsWith(MAIN_SCHOLIA);
}

/**
 * The regions that the analysis shows: those of the *Iliad* and of the main scholia.  Everything else on the page (other zones of
 * scholia, other texts) is left out.
 * @template {{passage: string}} R
 * @param {R[]} regions
 * @returns {{iliad: R[], scholia: R[]}}
 */
export function layoutRegions(regions) {
  return {
    iliad: regions.filter(r => passageKind(r.passage) === 'iliad'),
    scholia: regions.filter(r => isMainScholion(r.passage)),
  };
}

/**
 * The pages to choose from: those with one or more main scholia (DSE records for them) and no DSE errors.  Pages keep the order of
 * the codex.
 * @template {{urn: string}} P
 * @param {P[]} pages  The pages of the codex.
 * @param {Map<string, {passage: string}[]>} regionsBySurface  DSE regions by page URN (`indexRegionsBySurface`).
 * @param {(page: string) => number} dseErrors  Number of DSE errors on a page.
 * @returns {P[]}
 */
export function analyzablePages(pages, regionsBySurface, dseErrors) {
  return pages.filter(p => dseErrors(p.urn) === 0 && (regionsBySurface.get(p.urn) ?? []).some(r => isMainScholion(r.passage)));
}

/**
 * The smallest rectangle that contains every region.
 * @param {{x: number, y: number, w: number, h: number}[]} rois
 * @returns {{x: number, y: number, w: number, h: number} | null}  Null if there are no regions.
 */
export function boundingRoi(rois) {
  if (!rois.length) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rois) {
    x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y);
    x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/**
 * The page zones of a release: the rows of every collection documented as following the page zones model, by page.  A row's `Folio`
 * is the page URN and its `ImageRoI` the rectangle on an image (`urn:cite2:hmt:vaimg.v1:VA012RN_0013@x,y,w,h`).  A table whose first
 * column is not named `urn` (as in `va-text-blocks.cex`, whose first column is `IliadZone`) is read with its first column as the URN.
 * Rows without a usable page or rectangle are left out.  A page may have more than one zone.
 * @param {import('./hmt-release.js').HmtRelease} release
 * @returns {Map<string, {urn: string, image: string, roi: {x: number, y: number, w: number, h: number}}[]>}
 */
export function pageZones(release) {
  const trim = (/** @type {string} */ u) => u.trim().replace(/:$/, '');
  const wanted = new Set(release.dataModels().filter(m => trim(m.model) === trim(PAGEZONES_MODEL)).map(m => m.collection));
  /** @type {Map<string, {urn: string, image: string, roi: {x: number, y: number, w: number, h: number}}[]>} */
  const out = new Map();
  if (!wanted.size) return out;
  for (const block of release.citeData()) {
    const field = (/** @type {string} */ name) => block.header.find(h => h.trim().toLowerCase() === name);
    const urnField = field('urn') ?? block.header[0];
    const folioField = field('folio'), roiField = field('imageroi');
    if (!urnField || !folioField || !roiField) continue;
    for (const row of block.rows) {
      if (!wanted.has(collectionOfObject(row[urnField]) ?? '')) continue;
      const parsed = parseImageRoi(row[roiField] ?? '');
      const page = (row[folioField] ?? '').trim();
      if (!parsed || !page) continue;
      const list = out.get(page) ?? [];
      list.push({ urn: row[urnField].trim(), ...parsed });
      out.set(page, list);
    }
  }
  return out;
}

/** Identifier of an image without its collection: `urn:cite2:hmt:vaimg.v1:VA012RN_0013` gives `VA012RN_0013`.  @param {string} urn */
export const imageId = urn => urn.trim().split(':').pop() ?? '';

/** Pieces thinner than this (a fraction of the image) are left out when a region is trimmed: they are slivers of rounding, not text. */
export const MIN_PIECE = 0.003;

/**
 * Trim away the part of a region that overlaps an area.  The remainder is cut into rectangles: a strip above the area and a strip
 * below it, each as wide as the region, and, between them, a strip on the left and a strip on the right of the area.  A scholion
 * that starts above the *Iliad* and goes on beside it (or starts beside it and goes on below) so gives two rectangles.  A region
 * that does not overlap the area, or that nothing is left of, is returned as it is.
 * @param {{x: number, y: number, w: number, h: number}} roi
 * @param {{x: number, y: number, w: number, h: number}} area
 * @returns {{x: number, y: number, w: number, h: number}[]}
 */
export function trimRoi(roi, area) {
  const r = { l: roi.x, t: roi.y, r: roi.x + roi.w, b: roi.y + roi.h };
  const a = { l: area.x, t: area.y, r: area.x + area.w, b: area.y + area.h };
  if (r.r <= a.l || r.l >= a.r || r.b <= a.t || r.t >= a.b) return [roi];       // no overlap
  /** @type {{x: number, y: number, w: number, h: number}[]} */ const out = [];
  /** @param {number} l @param {number} t @param {number} rt @param {number} b */
  const add = (l, t, rt, b) => { if (rt - l >= MIN_PIECE && b - t >= MIN_PIECE) out.push({ x: l, y: t, w: rt - l, h: b - t }); };
  if (r.t < a.t) add(r.l, r.t, r.r, a.t);                                          // above
  const mt = Math.max(r.t, a.t), mb = Math.min(r.b, a.b);
  if (r.l < a.l) add(r.l, mt, a.l, mb);                                            // left of the area
  if (r.r > a.r) add(a.r, mt, r.r, mb);                                            // right of it
  if (r.b > a.b) add(r.l, a.b, r.r, r.b);                                          // below
  return out.length ? out : [roi];
}

/**
 * The scholia regions with the part that overlaps the *Iliad* area trimmed away: a region that overlaps it is replaced by its
 * pieces.  Every piece has the passage of its region, so they can be treated as one scholion.
 * @template {{passage: string, roi: {x: number, y: number, w: number, h: number}}} R
 * @param {R[]} regions
 * @param {{x: number, y: number, w: number, h: number} | null} area  The area of the *Iliad* text (`boundingRoi`).
 * @returns {R[]}
 */
export function trimScholia(regions, area) {
  if (!area) return regions;
  return regions.flatMap(r => trimRoi(r.roi, area).map(roi => ({ ...r, roi })));
}

/**
 * *Iliad* references (`1.5`) in the order of the poem, with runs of consecutive lines of a book joined: `1.5–8, 1.12`.
 * @param {Iterable<string>} refs
 * @returns {string}
 */
export function formatRefs(refs) {
  const nums = [...new Set(refs)].map(r => { const m = /^(\d+)\.(\d+)$/.exec(r); return m ? { book: +m[1], line: +m[2], ref: r } : { book: Infinity, line: 0, ref: r }; })
    .sort((a, b) => a.book - b.book || a.line - b.line || a.ref.localeCompare(b.ref));
  /** @type {string[]} */ const out = [];
  for (let i = 0; i < nums.length;) {
    let j = i;
    while (j + 1 < nums.length && nums[j + 1].book === nums[i].book && nums[j + 1].line === nums[j].line + 1 && nums[i].book !== Infinity) j++;
    out.push(j > i ? `${nums[i].book}.${nums[i].line}–${nums[j].line}` : nums[i].ref);
    i = j + 1;
  }
  return out.join(', ');
}
