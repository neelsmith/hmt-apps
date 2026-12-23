// @ts-check
/**
 * Analysis of page layout (mise en page), `mep.html`: choosing the pages of the Venetus A to analyze, and sorting the regions of
 * a page into the *Iliad* text and the main scholia.  Pure functions; no DOM access.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { dseKey, passageKind, parseImageRoi } from './dse.js';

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

// --- the zones of a page --------------------------------------------------------------------------

/**
 * How the zones of a page follow from the *Iliad* block.  The numbers were measured on one recto (VA085RN_0086 = 85 recto), where the
 * RoIs of the page and of the four text blocks are marked: *Iliad* block 0.1516,0.2361,0.4452,0.4918; exterior scholia 0.5975,0.2320,
 * 0.2048,0.4948; upper scholia 0.1599,0.1256,0.6407,0.1067; lower scholia 0.1425,0.7271,0.6635,0.1062; whole page 0.0449,0.0708,0.8380,0.8658.
 * Each is a fraction of the width (`W`) or the height (`H`) of the *Iliad* block, so it scales with it.  They are for a recto, whose
 * exterior side is the right.  A verso is not the mirror image of a recto: it has its own measurements (`VERSO_SAMPLE`).
 */
export const ZONE_RATIOS = {
  exteriorWidth: 0.46,      // of W: the exterior scholia block, from the *Iliad* block outwards, as high as the *Iliad* block
  upperHeight: 0.217,       // of H: the upper scholia block, above the *Iliad* block, as wide as it and the exterior block together
  lowerHeight: 0.2159,      // of H: the lower scholia block, below it, as wide as the upper
  pageInner: 0.2397,        // of W: the page beyond the *Iliad* block on the inner (binding) side
  pageOuter: 0.1826,        // of W: the page beyond the exterior block
  pageTop: 0.1192,          // of H: the page above the upper scholia block
  pageBottom: 0.2084,       // of H: the page below the lower scholia block
};

/** How far down the physical page the lower scholia zone may reach, as a fraction of the height of the page rectangle: the pages that were measured are shorter than the ones they model. */
export const LOWER_ZONE_REACH = 0.95;

/**
 * The zones of a verso, measured on one verso page (RoIs of the page and of the four text blocks).  Each block is kept as its
 * position and size relative to the *Iliad* block of that page (`dx`, `dy` as fractions of its width and height from its top-left
 * corner; `w`, `h` as fractions of its width and height), so that it scales with the *Iliad* block of any other verso.
 * Unlike those of a recto, the blocks of a verso do not all touch the *Iliad* block (there is a gap between it and the exterior
 * block) and the exterior block is a little taller than it.
 */
export const VERSO_SAMPLE = {
  iliad: { x: 0.5072, y: 0.2161, w: 0.3451, h: 0.4760 },
  page: { x: 0.1146, y: 0.0780, w: 0.8289, h: 0.8606 },
  upper: { x: 0.2100, y: 0.1166, w: 0.6199, h: 0.0888 },
  exterior: { x: 0.2184, y: 0.2054, w: 0.2114, h: 0.5117 },
  lower: { x: 0.2200, y: 0.7177, w: 0.6308, h: 0.1381 },
};

/** @param {{x: number, y: number, w: number, h: number}} r  A block of the verso sample. */
const versoRelative = r => { const i = VERSO_SAMPLE.iliad; return { dx: (r.x - i.x) / i.w, dy: (r.y - i.y) / i.h, w: r.w / i.w, h: r.h / i.h }; };
/** The blocks of a verso relative to its *Iliad* block. */
export const VERSO_RATIOS = { page: versoRelative(VERSO_SAMPLE.page), upper: versoRelative(VERSO_SAMPLE.upper), exterior: versoRelative(VERSO_SAMPLE.exterior), lower: versoRelative(VERSO_SAMPLE.lower) };

/**
 * Which side of the page is the exterior one: the right of a recto, the left of a verso.
 * @param {string} pageUrn  `urn:cite2:hmt:msA.v1:12r`
 * @returns {'right' | 'left' | null}  Null if the page name ends in neither `r` nor `v`.
 */
export function exteriorSide(pageUrn) {
  const id = pageUrn.trim().split(':').pop() ?? '';
  return /r$/i.test(id) ? 'right' : /v$/i.test(id) ? 'left' : null;
}

/**
 * @typedef {{x: number, y: number, w: number, h: number}} Rect
 * @typedef {Object} PageZones
 * @property {'right' | 'left'} side  The exterior side.
 * @property {Rect} page      The whole physical page.
 * @property {Rect} iliad     The *Iliad* block.
 * @property {Rect} upper     The upper scholia block.
 * @property {Rect} exterior  The exterior scholia block.
 * @property {Rect} lower     The lower scholia block.
 * @property {Rect} bounds    The smallest rectangle round the three scholia blocks.
 * @property {'frame' | 'estimated'} source  Whether the zones follow from the page's frame in the release (`pageZonesFromFrame`) or are estimated from the *Iliad* block alone (`pageZones`).
 */

/**
 * The zones of a page, worked out from its *Iliad* block (the smallest rectangle round all its *Iliad* lines): with `ZONE_RATIOS` for a
 * recto, with `VERSO_RATIOS` for a verso (which is not the mirror image of a recto).  The three scholia blocks together are the
 * target area for the placing of scholia.
 * @param {Rect} iliad  The *Iliad* block.
 * @param {'right' | 'left'} side  The exterior side of the page.
 * @param {number} [lowerReach]  How far down the physical page the lower zone is allowed to reach (a fraction of the height of the page rectangle, from its top; 0 for the zone as measured).
 * @returns {PageZones}
 */
export function pageZones(iliad, side, lowerReach = LOWER_ZONE_REACH) {
  return extendLower({ ...pageZonesMeasured(iliad, side), source: 'estimated' }, lowerReach);
}

/**
 * Let the lower zone reach down to a given share of the height of the physical page, if it ends higher.
 * @param {PageZones} z
 * @param {number} reach  Fraction of the height of the page rectangle, from its top.
 * @returns {PageZones}
 */
function extendLower(z, reach) {
  const bottom = z.page.y + reach * z.page.h;
  if (z.lower.y + z.lower.h >= bottom) return z;
  const lower = { ...z.lower, h: bottom - z.lower.y };
  const x0 = Math.min(z.upper.x, z.exterior.x, lower.x), x1 = Math.max(z.upper.x + z.upper.w, z.exterior.x + z.exterior.w, lower.x + lower.w);
  const y0 = Math.min(z.upper.y, z.exterior.y, lower.y);
  return { ...z, lower, bounds: { x: x0, y: y0, w: x1 - x0, h: bottom - y0 } };
}

/** The zones as measured, before the lower zone is extended. @param {Rect} iliad @param {'right' | 'left'} side @returns {PageZones} */
function pageZonesMeasured(iliad, side) {
  const W = iliad.w, H = iliad.h;
  const box = (/** @type {{dx: number, dy: number, w: number, h: number}} */ r) => ({ x: iliad.x + r.dx * W, y: iliad.y + r.dy * H, w: r.w * W, h: r.h * H });
  const hull = (/** @type {Rect[]} */ rs) => { const x0 = Math.min(...rs.map(r => r.x)), y0 = Math.min(...rs.map(r => r.y)); return { x: x0, y: y0, w: Math.max(...rs.map(r => r.x + r.w)) - x0, h: Math.max(...rs.map(r => r.y + r.h)) - y0 }; };
  if (side === 'left') {
    const upper = box(VERSO_RATIOS.upper), exterior = box(VERSO_RATIOS.exterior), lower = box(VERSO_RATIOS.lower);
    return { side, page: box(VERSO_RATIOS.page), iliad, upper, exterior, lower, bounds: hull([upper, exterior, lower]), source: 'estimated' };
  }
  const R = ZONE_RATIOS;
  const exW = R.exteriorWidth * W, upH = R.upperHeight * H, loH = R.lowerHeight * H;
  const right = iliad.x + W + exW;                                   // outer edge of the exterior block
  /** @type {Rect} */ const exterior = { x: iliad.x + W, y: iliad.y, w: exW, h: H };
  /** @type {Rect} */ const upper = { x: iliad.x, y: iliad.y - upH, w: right - iliad.x, h: upH };
  /** @type {Rect} */ const lower = { x: iliad.x, y: iliad.y + H, w: right - iliad.x, h: loH };
  const pageTop = upper.y - R.pageTop * H, pageBottom = lower.y + lower.h + R.pageBottom * H;
  /** @type {Rect} */ const page = { x: iliad.x - R.pageInner * W, y: pageTop, w: (right + R.pageOuter * W) - (iliad.x - R.pageInner * W), h: pageBottom - pageTop };
  return { side, page, iliad, upper, exterior, lower, bounds: hull([upper, exterior, lower]), source: 'estimated' };
}

/** The data model of the datasets that give the frame of each page of a codex. */
export const PAGEZONES_MODEL = 'urn:cite2:hmt:pagezones.v1:';

/**
 * The size of the physical page of the Venetus A, in mm, that the frame of a page (an RoI on its image) stands for, and the
 * measures in mm that define the zones of a page in that frame.
 */
export const FRAME_MM = {
  width: 285, height: 390,
  iliadInset: 47,       // the *Iliad* block begins this far from the interior side of the page ...
  iliadWidth: 105,      // ... and is this wide
  exteriorGap: 28,      // the exterior scholia block begins this far beyond the *Iliad* block, on the exterior side ...
  exteriorWidth: 64,    // ... and is this wide
  exteriorMargin: 15,   // it reaches this far above and below the *Iliad* block
  upperHeight: 40,      // the upper scholia block, above the exterior block
  lowerHeight: 50,      // the lower scholia block, below it
};

/**
 * The frames of the pages that the release gives: the RoI on an image that stands for the whole physical page, from the datasets
 * with the data model `urn:cite2:hmt:pagezones.v1:` (one row per page, with its page in the column `Folio` and the RoI in the
 * column `ImageRoI`; the first column names the record).
 * @param {{dataModels: () => {collection: string, model: string}[], citeData: () => {header: string[], rows: Record<string, string>[]}[]}} release
 * @returns {Map<string, {image: string, roi: {x: number, y: number, w: number, h: number}}>}  By page URN.
 */
export function pageFrames(release) {
  const collections = new Set(release.dataModels().filter(m => m.model === PAGEZONES_MODEL).map(m => m.collection));
  /** @type {Map<string, {image: string, roi: {x: number, y: number, w: number, h: number}}>} */ const out = new Map();
  if (!collections.size) return out;
  for (const block of release.citeData()) {
    const col = (/** @type {string} */ name) => block.header.find(h => h.toLowerCase() === name);
    const folio = col('folio'), roi = col('imageroi'), first = block.header[0];
    if (!folio || !roi || !first) continue;
    for (const row of block.rows) {
      const urn = (row[first] ?? '').trim();
      if (!collections.has(urn.slice(0, urn.lastIndexOf(':') + 1))) continue;
      const parsed = parseImageRoi(row[roi] ?? '');
      const page = (row[folio] ?? '').trim();
      if (parsed && page) out.set(page, { image: parsed.image, roi: parsed.roi });
    }
  }
  return out;
}

/**
 * The zones of a page from its frame (the RoI that stands for the whole physical page, `FRAME_MM`): the *Iliad* block has the
 * vertical limits of the *Iliad* lines and a fixed place across the page, measured from the interior side (the left of a recto, the
 * right of a verso); the exterior scholia block lies beyond it, on the exterior side, reaching above and below it; the upper and
 * lower scholia blocks run along the *Iliad* block and the exterior block together.
 * @param {Rect} frame  The page's frame, as fractions of its image.
 * @param {number} top  The smallest y of the *Iliad* lines of the page.
 * @param {number} bottom  The largest y + h of the *Iliad* lines.
 * @param {'right' | 'left'} side  The exterior side of the page.
 * @param {number} [lowerReach]  See `pageZones`.
 * @returns {PageZones}
 */
export function pageZonesFromFrame(frame, top, bottom, side, lowerReach = LOWER_ZONE_REACH) {
  const M = FRAME_MM, sx = frame.w / M.width, sy = frame.h / M.height;
  const iw = M.iliadWidth * sx;
  const ix = side === 'right' ? frame.x + M.iliadInset * sx : frame.x + frame.w - M.iliadInset * sx - iw;
  /** @type {Rect} */ const iliad = { x: ix, y: top, w: iw, h: bottom - top };
  const ew = M.exteriorWidth * sx, gap = M.exteriorGap * sx;
  const ex = side === 'right' ? ix + iw + gap : ix - gap - ew;
  /** @type {Rect} */ const exterior = { x: ex, y: top - M.exteriorMargin * sy, w: ew, h: iliad.h + 2 * M.exteriorMargin * sy };
  const x0 = Math.min(ix, ex), x1 = Math.max(ix + iw, ex + ew);
  /** @type {Rect} */ const upper = { x: x0, y: exterior.y - M.upperHeight * sy, w: x1 - x0, h: M.upperHeight * sy };
  /** @type {Rect} */ const lower = { x: x0, y: exterior.y + exterior.h, w: x1 - x0, h: M.lowerHeight * sy };
  const hullY0 = upper.y, hullY1 = lower.y + lower.h;
  return extendLower({ side, page: frame, iliad, upper, exterior, lower, bounds: { x: x0, y: hullY0, w: x1 - x0, h: hullY1 - hullY0 }, source: 'frame' }, lowerReach);
}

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

// --- the proximity theory ---------------------------------------------------------------------------

/**
 * The area each scholion needs: the area of its rectangles, except that where rectangles of two or more scholia overlap, the
 * overlap is shared out evenly among those scholia (take the area of its regions, deduct the overlaps, add back its share of them).
 * Computed exactly on the grid made by all the rectangle edges.  Rectangles of one scholion that overlap count the overlap once.
 * The areas add up to the area covered by all the rectangles together.
 * @param {{passage: string, roi: {x: number, y: number, w: number, h: number}}[]} regions  Usually the trimmed scholia regions.
 * @returns {Map<string, number>}  By scholion key (`dseKey` of the passage).
 */
export function sharedAreas(regions) {
  const keyOf = (/** @type {string} */ passage) => dseKey(passage) ?? passage;
  /** @type {Map<string, number>} */ const out = new Map(regions.map(r => [keyOf(r.passage), 0]));
  const xs = [...new Set(regions.flatMap(r => [r.roi.x, r.roi.x + r.roi.w]))].sort((a, b) => a - b);
  const ys = [...new Set(regions.flatMap(r => [r.roi.y, r.roi.y + r.roi.h]))].sort((a, b) => a - b);
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
    const mx = (xs[i] + xs[i + 1]) / 2, my = (ys[j] + ys[j + 1]) / 2;
    const owners = new Set(regions.filter(r => mx > r.roi.x && mx < r.roi.x + r.roi.w && my > r.roi.y && my < r.roi.y + r.roi.h).map(r => keyOf(r.passage)));
    if (!owners.size) continue;
    const share = (xs[i + 1] - xs[i]) * (ys[j + 1] - ys[j]) / owners.size;
    for (const k of owners) out.set(k, (out.get(k) ?? 0) + share);
  }
  return out;
}

/**
 * What the proximity model needs to place each main scholion of a page: its area, its shape, and the point it should be close to.
 * The area is the area of the rectangles the scholion occupies on the page (the trimmed pieces, so a scholion shared by two
 * rectangles counts both; see `trimScholia`), with areas that overlap other scholia shared out evenly (`sharedAreas`).  The shape (width over height, in pixels) is that of the rectangle the scholion is
 * indexed with.  The target is the middle of the first *Iliad* line the scholion comments on (the first of those that are on the
 * page).  A scholion that comments on no *Iliad* line of the page is left out.
 * @template {{passage: string, roi: {x: number, y: number, w: number, h: number}}} R
 * @param {R[]} indexed    The scholia regions as indexed (before trimming).
 * @param {R[]} trimmed    The same, trimmed of the overlap with the *Iliad* area (`trimScholia`).
 * @param {R[]} iliad      The *Iliad* regions of the page.
 * @param {(passage: string) => string | null} iliadRef      Reference of an *Iliad* passage (`1.5`).
 * @param {(passage: string) => string[]} refsOf              The *Iliad* references a scholion comments on.
 * @param {number} aspect  Width over height of the image in pixels.
 * @returns {{items: {passage: string, area: number, shape: number, target: {x: number, y: number}}[], unplaced: {passage: string, reason: string}[]}}
 */
export function proximityItems(indexed, trimmed, iliad, iliadRef, refsOf, aspect) {
  /** @type {Map<string, {x: number, y: number}>} */ const centre = new Map();
  for (const r of iliad) {
    const ref = iliadRef(r.passage);
    if (ref) centre.set(ref, { x: r.roi.x + r.roi.w / 2, y: r.roi.y + r.roi.h / 2 });
  }
  /** @param {R[]} list @returns {Map<string, R[]>} */
  const byScholion = list => { /** @type {Map<string, R[]>} */ const m = new Map(); for (const r of list) { const k = dseKey(r.passage) ?? r.passage; m.set(k, [...(m.get(k) ?? []), r]); } return m; };
  const trimmedBy = byScholion(trimmed);
  const shared = sharedAreas(trimmed);
  /** @type {{passage: string, area: number, shape: number, target: {x: number, y: number}}[]} */ const items = [];
  /** @type {{passage: string, reason: string}[]} */ const unplaced = [];
  for (const [key, regions] of byScholion(indexed)) {
    const passage = regions[0].passage;
    const here = refsOf(passage).filter(ref => centre.has(ref)).sort(compareDocumentOrder).map(ref => centre.get(ref));   // the lines of the page it comments on, in order
    if (!here.length) { unplaced.push({ passage, reason: 'comments on no Iliad line of this page' }); continue; }
    const box = /** @type {{x: number, y: number, w: number, h: number}} */ (boundingRoi(regions.map(r => r.roi)));
    const area = trimmedBy.has(key) ? (shared.get(key) ?? 0) : regions.reduce((s, r) => s + r.roi.w * r.roi.h, 0);
    const target = /** @type {{x: number, y: number}} */ (here[0]);     // the middle of the first line it comments on
    items.push({ passage, area, shape: (box.w * aspect) / box.h, target });
  }
  return { items, unplaced };
}

/**
 * Compare the area the scholia need with the area the target area offers: the total area of the (trimmed) scholia regions (where
 * they overlap, counted once: the sum of `sharedAreas`) against
 * the area of the three scholia blocks (upper, exterior, lower), both as fractions of the page image.  When less is available than
 * is needed, no placement without overlap can exist.  With the regions of a placement it also gives the area left unused in the
 * target area after placing them (the placed regions lie inside it).
 * @param {{passage: string, roi: {x: number, y: number, w: number, h: number}}[]} trimmed  The trimmed main scholia regions.
 * @param {{upper: {w: number, h: number}, exterior: {w: number, h: number}, lower: {w: number, h: number}}} zones  See `pageZones`.
 * @param {{roi: {w: number, h: number}}[]} [placed]  The regions of the proximity placement.
 * @returns {{needed: number, available: number, short: boolean, unused: number}}
 */
export function areaCheck(trimmed, zones, placed = []) {
  const needed = [...sharedAreas(trimmed).values()].reduce((s, a) => s + a, 0);
  const available = [zones.upper, zones.exterior, zones.lower].reduce((s, z) => s + z.w * z.h, 0);
  const used = placed.reduce((s, r) => s + r.roi.w * r.roi.h, 0);
  return { needed, available, short: available < needed - 1e-12, unused: Math.max(0, available - used) };
}

/** The narrowest a reflowed scholion may be: width over height. */
export const MIN_SHAPE = 0.4;
/** Each reflow step makes the block this much narrower (and taller), keeping its area. */
export const SHAPE_STEP = 1.6;
/** Preference for the indexed shape: a cost, in image heights, per unit of ln(indexed shape / chosen shape); only decides between nearly equal placements. */
export const SHAPE_PENALTY = 0.002;
/** Preference for a plain rectangle over a wrapped shape, in image heights; only decides between nearly equal placements. */
export const WRAP_PENALTY = 0.003;
/** Height of a line of scholia text, in image heights: the unit in which a wrapped scholion is built (its first, middle and last lines). */
export const LINE_HEIGHT = 0.009;

/**
 * Compare two passage URNs in document order: the references (the part after the last colon) compared number by number, so
 * that `1.9` comes before `1.28`.
 * @param {string} a
 * @param {string} b
 */
export function compareDocumentOrder(a, b) {
  const parts = (/** @type {string} */ u) => (u.slice(u.lastIndexOf(':') + 1).match(/\d+|[^\d.\-]+/g) ?? []);
  const x = parts(a), y = parts(b);
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    if (x[i] === y[i]) continue;
    const n = /^\d+$/.test(x[i]), m = /^\d+$/.test(y[i]);
    if (n && m) return Number(x[i]) - Number(y[i]);
    return x[i] < y[i] ? -1 : 1;
  }
  return x.length - y.length || (a < b ? -1 : a > b ? 1 : 0);
}

/** @typedef {{y0: number, h: number, free: [number, number][]}} TapeRow */
/**
 * A tape of area: rows of free space read from left to right, then top to bottom.  Positions on it are areas.
 * @param {TapeRow[]} rows
 */
function buildTape(rows) {
  const eps = 1e-9;
  /** @type {{a: number, b: number, y0: number, h: number, A0: number, A1: number, M0: number}[]} */ const units = [];
  let len = 0, mom = 0;
  for (const row of rows) for (const [a, b] of row.free) if (b - a > eps) {
    const A = (b - a) * row.h;
    units.push({ a, b, y0: row.y0, h: row.h, A0: len, A1: len + A, M0: mom });
    len += A; mom += A * (row.y0 + row.h / 2);
  }
  const index = (/** @type {number} */ u) => { let lo = 0, hi = units.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (units[m].A0 <= u) lo = m; else hi = m - 1; } return lo; };
  /** moment of the tape up to u: the integral of the height of the row along the tape */
  const M = (/** @type {number} */ u) => { const k = units[index(u)]; return k.M0 + (Math.min(u, k.A1) - k.A0) * (k.y0 + k.h / 2); };
  return { units, len, index, M };
}

/**
 * The stretches of a tape for scholia in order (areas `areas`, targets `ty`) that make the sum of the height differences between
 * the middle of each stretch and its target smallest: exact, by dynamic programming over the start of each stretch on a grid of
 * 1/3000 of the tape.  A stretch begins where the one before ends or later.  Null if they do not fit.
 * @param {ReturnType<typeof buildTape>} tape
 * @param {number[]} areas
 * @param {number[]} ty
 * @param {number} [minStart]  The first stretch begins here or later.
 * @param {number} [maxEnd]  The last stretch ends here or earlier.
 * @returns {number[] | null}  The start of each stretch.
 */
function tapeStarts(tape, areas, ty, minStart = 0, maxEnd = Infinity) {
  const n = areas.length, G = 4000;
  if (!n) return [];
  if (!tape.units.length) return null;
  const dU = tape.len / G;
  const lens = areas.map(a => Math.ceil(a / dU - 1e-9));
  /** @type {Float64Array[]} */ const arg = [];
  let prevG = /** @type {Float64Array | null} */ (null), prevGi = /** @type {Float64Array | null} */ (null);
  for (let i = 0; i < n; i++) {
    const b = new Float64Array(G + 1).fill(Infinity);
    for (let c = i === 0 ? Math.ceil(minStart / dU - 1e-9) : 0; c + lens[i] <= G && c * dU + areas[i] <= maxEnd + 1e-9; c++) {
      let base = 0;
      if (i > 0) { const k = c - lens[i - 1]; if (k < 0) continue; base = /** @type {Float64Array} */ (prevG)[k]; if (!isFinite(base)) continue; }
      const st = c * dU, en = Math.min(st + areas[i], tape.len);
      b[c] = base + Math.abs((tape.M(en) - tape.M(st)) / (en - st) - ty[i]);
    }
    const g = new Float64Array(G + 1), gi = new Float64Array(G + 1);
    let m = Infinity, mi = -1;
    for (let c = 0; c <= G; c++) { if (b[c] < m - 1e-12) { m = b[c]; mi = c; } g[c] = m; gi[c] = mi; }
    arg.push(gi); prevG = g; prevGi = gi;
  }
  if (!isFinite(/** @type {Float64Array} */ (prevG)[G])) return null;
  const starts = new Array(n);
  let c = /** @type {Float64Array} */ (prevGi)[G];
  for (let i = n - 1; i >= 0; i--) { starts[i] = c * dU; if (i > 0) c = arg[i - 1][c - lens[i - 1]]; }
  return starts;
}

/**
 * The rectangles that text of area `area` makes flowing along a tape from `st`: a first line from some point on, full lines
 * (joined into one rectangle), a last line.  Coordinates in the tape's space; `aspect` converts x back to image fractions.
 * @param {ReturnType<typeof buildTape>} tape
 * @param {string} passage
 * @param {number} st
 * @param {number} area
 * @param {number} ty
 * @param {number} aspect
 * @param {number} bottom  The bottom of the space the scholia should be in.
 */
function tapePlacement(tape, passage, st, area, ty, aspect, bottom) {
  const eps = 1e-9, { units } = tape, en = Math.min(st + area, tape.len);
  /** @type {{x: number, y: number, w: number, h: number}[]} */ const pieces = [];
  for (let k = tape.index(st); k < units.length && units[k].A0 < en - eps; k++) {
    const u = units[k], u0 = Math.max(st, u.A0), u1 = Math.min(en, u.A1);
    if (u1 - u0 <= eps) continue;
    const xa = u.a + (u0 - u.A0) / u.h, xb = u.a + (u1 - u.A0) / u.h;
    const prev = pieces[pieces.length - 1];
    if (prev && Math.abs(prev.x - xa) < 1e-9 && Math.abs(prev.w - (xb - xa)) < 1e-9 && Math.abs(prev.y + prev.h - u.y0) < 1e-9) prev.h += u.h;
    else pieces.push({ x: xa, y: u.y0, w: xb - xa, h: u.h });
  }
  const mid = (tape.M(en) - tape.M(st)) / (en - st);
  const x0 = Math.min(...pieces.map(r => r.x)), y0 = Math.min(...pieces.map(r => r.y));
  const x1 = Math.max(...pieces.map(r => r.x + r.w)), y1 = Math.max(...pieces.map(r => r.y + r.h));
  return { passage, pieces: pieces.map(r => ({ x: r.x / aspect, y: r.y, w: r.w / aspect, h: r.h })), roi: { x: x0 / aspect, y: y0, w: (x1 - x0) / aspect, h: y1 - y0 }, midY: mid, targetY: ty, distance: Math.abs(mid - ty), reshaped: true, wrapped: pieces.length > 1, overflows: y1 > bottom + eps };
}

/**
 * The proximity theory: where each scholion goes if it is as close as possible to the *Iliad* line it comments on.
 *  - The scholia are placed in the target area in successive document order (`compareDocumentOrder`): each begins at the same
 *    height as the one before it, or lower (and when at the same height, to its right).  There may be vertical gaps.
 *  - Scholia do not overlap each other or the *Iliad* area, and stay within the horizontal bounds of the target area.
 *  - How well a scholion is placed is how closely the height of its midpoint matches the height of the middle of the first *Iliad*
 *    line it comments on; the aim is the smallest sum of those differences over the page.  (The midpoint of a scholion of several
 *    rectangles is the centre of its area.)
 *  - A scholion has the area given (the theory does not fix its shape).  It is a rectangle (the indexed shape preferred, or
 *    narrower and taller), or it wraps like running text: a first line from some point to the right edge, full lines, and a last line
 *    from the left edge, as adjoining rectangles.  A plain rectangle is preferred to a wrapped one unless the wrapped one is
 *    placed noticeably closer.
 *  - If the total area of the scholia is more than the target area, the scholia may flow off its bottom (never beyond the horizontal
 *    bounds).  Otherwise they stay inside it, unless they cannot be placed there.
 * It is a greedy solution: the scholia are taken in document order, each at the best place that is left (positions tried on a grid
 * of `step`, in image heights), so the best layout overall is not guaranteed.
 * @param {{passage: string, area: number, shape: number, target: {x: number, y: number}}[]} items  See `proximityItems`.
 * @param {{x: number, y: number, w: number, h: number}} area  The *Iliad* area: nothing is placed on it.
 * @param {number} aspect  Width over height of the image in pixels.
 * @param {{x: number, y: number, w: number, h: number} | {upper: Box, exterior: Box, lower: Box}} bounds  The free space: the three scholia zones of the page (`pageZones`), or plain bounds, from which the *Iliad* area is left out.
 * @param {number} [step]
 * @returns {{placed: {passage: string, pieces: {x: number, y: number, w: number, h: number}[], roi: {x: number, y: number, w: number, h: number}, midY: number, targetY: number, distance: number, reshaped: boolean, wrapped: boolean, overflows: boolean}[], unplaced: {passage: string, reason: string, area: number}[], total: number, overflowed: boolean}}
 */
export function proximityLayout(items, area, aspect, bounds, step = 0.004) {
  // work in a space with the image height as 1 and the width `aspect`; rows of height `step` down from the top of the bounds
  const eps = 1e-9;
  /** @typedef {{x: number, y: number, w: number, h: number}} Box */
  // the free space is a set of rectangles: the zones given, or, for plain bounds, the bounds round the *Iliad* area
  /** @type {Box[]} */ let rects;
  if ('upper' in bounds) rects = [bounds.upper, bounds.exterior, bounds.lower];
  else {
    const b = bounds, ar = area, bx1 = b.x + b.w, by1 = b.y + b.h, ax1 = ar.x + ar.w, ay1 = ar.y + ar.h;
    const cx0 = Math.max(ar.x, b.x), cx1 = Math.min(ax1, bx1), cy0 = Math.max(ar.y, b.y), cy1 = Math.min(ay1, by1);
    rects = cx1 > cx0 && cy1 > cy0
      ? [{ x: b.x, y: b.y, w: b.w, h: cy0 - b.y }, { x: b.x, y: cy0, w: cx0 - b.x, h: cy1 - cy0 }, { x: cx1, y: cy0, w: bx1 - cx1, h: cy1 - cy0 }, { x: b.x, y: cy1, w: b.w, h: by1 - cy1 }].filter(r => r.w > eps && r.h > eps)
      : [b];
  }
  /** @type {Box[]} */ const Z = rects.map(r => ({ x: r.x * aspect, y: r.y, w: r.w * aspect, h: r.h }));
  const bx0 = Math.min(...Z.map(r => r.x)), bx1 = Math.max(...Z.map(r => r.x + r.w)), by0 = Math.min(...Z.map(r => r.y)), by1 = Math.max(...Z.map(r => r.y + r.h));
  const B = { x: bx0, y: by0, w: bx1 - bx0, h: by1 - by0 };
  const X0 = B.x, X1 = B.x + B.w;
  const available = Z.reduce((t, r) => t + r.w * r.h, 0);
  const lowest = Z.reduce((m, r) => (r.y + r.h > m.y + m.h ? r : m), Z[0]);      // the zone that is lowest: flowing off the bottom goes on in its columns
  /** the x intervals free across the whole of the heights y0 to y1 (in the zones, plus, when flowing off the bottom, those below) */
  const runsAt = (/** @type {number} */ y0, /** @type {number} */ y1, /** @type {boolean} */ overflow) => {
    /** @type {[number, number][]} */ const out = [];
    for (const r of overflow ? [...Z, { x: lowest.x, y: lowest.y + lowest.h, w: lowest.w, h: 4 }] : Z) if (r.y <= y0 + eps && r.y + r.h >= y1 - eps) out.push([r.x, r.x + r.w]);
    return out.sort((p, q) => p[0] - q[0]);
  };
  const lhRows = Math.max(1, Math.round(LINE_HEIGHT / step)), lh = lhRows * step;
  const baseRows = Math.floor(B.h / step + eps);
  const maxRows = Math.ceil((2 - B.y) / step);      // flowing off the bottom: down to twice the height of the image
  const sized = [];
  /** @type {{passage: string, reason: string, area: number}[]} */ const unplaced = [];
  for (const it of items) {
    const A = it.area * aspect;
    if (!(A > 0)) { unplaced.push({ passage: it.passage, reason: 'no area', area: it.area }); continue; }
    // rectangles: the indexed shape, then narrower and taller (never narrower than MIN_SHAPE), and one the full width
    /** @type {{hRows: number, w: number, pen: number}[]} */ const shapes = [];
    const add = (/** @type {number} */ sh) => {
      const hRows = Math.max(1, Math.round(Math.sqrt(A / sh) / step)), w = A / (hRows * step);
      if (w <= B.w + eps && !shapes.some(x => x.hRows === hRows)) shapes.push({ hRows, w, pen: SHAPE_PENALTY * Math.abs(Math.log(it.shape / (w / (hRows * step)))) });
    };
    for (let f = 1; it.shape / f >= MIN_SHAPE - eps || f === 1; f *= SHAPE_STEP) { add(Math.max(it.shape / f, f === 1 ? 1e-3 : MIN_SHAPE)); if (f > 1e6) break; }
    shapes.push({ hRows: Math.max(1, Math.ceil(A / B.w / step)), w: A / (Math.max(1, Math.ceil(A / B.w / step)) * step), pen: SHAPE_PENALTY * 4 });
    sized.push({ it, A, ty: it.target.y, shapes, idx: 0 });
  }
  sized.sort((a, b) => compareDocumentOrder(a.it.passage, b.it.passage));
  sized.forEach((s, i) => { s.idx = i; });
  const totalArea = sized.reduce((t, s) => t + s.A, 0);

  /** @param {boolean} overflow */
  const run = overflow => {
    const rMax = overflow ? maxRows : baseRows;
    /** @type {[number, number][][]} */ const occ = [];       // occupied x intervals, by row
    const rowsOf = (/** @type {number} */ r) => occ[r] ?? (occ[r] = []);
    /** is the piece free: x from a to b, rows r to r+n */
    const free = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ r, /** @type {number} */ n) => {
      if (r < 0 || r + n > rMax) return false;
      const y0 = B.y + r * step, y1 = y0 + n * step;
      let cover = 0;     // the piece lies in the free space if the zones cover all of it
      for (const z of overflow ? [...Z, { x: lowest.x, y: lowest.y + lowest.h, w: lowest.w, h: 4 }] : Z) cover += Math.max(0, Math.min(b, z.x + z.w) - Math.max(a, z.x)) * Math.max(0, Math.min(y1, z.y + z.h) - Math.max(y0, z.y));
      if (cover < (b - a) * (y1 - y0) - 1e-9) return false;
      for (let k = r; k < r + n; k++) { const o = occ[k]; if (o && o.some(([c, d]) => a < d - eps && b > c + eps)) return false; }
      return true;
    };
    /** the free run of a line at row r that contains x (the zones only, not the scholia already placed) */
    const staticRun = (/** @type {number} */ r, /** @type {number} */ x, /** @type {number} */ n) => {
      const y0 = B.y + r * step;
      return runsAt(y0, y0 + n * step, overflow).find(([a, b]) => x >= a - eps && x < b - eps) ?? null;
    };
    /** @type {{placed: any[], failed: any[]}} */
    const out = { placed: [], failed: [] };
    let prevRow = 0, prevX = X0;
    for (const s of sized) {
      /** @type {{pieces: {x: number, r: number, w: number, n: number}[], mid: number, score: number, cost: number, wrapped: boolean, shape: any} | null} */ let best = null;
      const consider = (/** @type {{x: number, r: number, w: number, n: number}[]} */ pieces, /** @type {boolean} */ wrapped, /** @type {number} */ pen, /** @type {any} */ shape) => {
        let sum = 0, cy = 0;
        for (const q of pieces) { const ar = q.w * q.n * step; sum += ar; cy += ar * (B.y + (q.r + q.n / 2) * step); }
        const mid = cy / sum, cost = Math.abs(mid - s.ty), score = cost + pen;
        if (!best || score < best.score - eps) best = { pieces, mid, score, cost, wrapped, shape };
      };
      // a row is tried when it can still beat the best so far; rows are tried outwards from the one that puts the midpoint on the target
      const scan = (/** @type {number} */ cOff, /** @type {number} */ pen, /** @type {(r: number) => void} */ tryRow, slack = 0) => {
        const ideal = Math.round((s.ty - cOff - B.y) / step);
        for (let d = 0; ; d++) {
          const lo = ideal - d, hi = ideal + d;
          if (best && (d - 1 - slack) * step + pen > best.score) break;
          if (lo < prevRow && hi > rMax) break;
          if (lo >= prevRow && lo < rMax) tryRow(lo);
          if (d && hi >= prevRow && hi < rMax) tryRow(hi);
          if (d > rMax + 2) break;
        }
      };
      for (const sh of s.shapes) {
        const w = sh.w, n = sh.hRows;
        scan(n * step / 2, sh.pen, r => {
          for (let x = (r === prevRow ? Math.max(X0, prevX) : X0); x + w <= X1 + eps; x += step) {
            if (free(x, x + w, r, n)) { consider([{ x, r, w, n }], false, sh.pen, sh); return; }
          }
        });
      }
      // wrapped: a first line from xs to the right edge of the free run, full lines, and a last line from its left edge
      const T = s.A / lh;
      scan(Math.max(lhRows * step, T / B.w * lh) / 2, WRAP_PENALTY, r => {
        for (let xs = (r === prevRow ? Math.max(X0, prevX) : X0) + step; xs < X1; xs += step) {
          const run = staticRun(r, xs, lhRows);
          if (!run) continue;
          const [xl, xr] = run, W = xr - xl, fl = xr - xs;
          if (fl < 2 * step || W < 4 * step || T <= fl + eps) continue;
          const rest = T - fl, k = Math.floor(rest / W + eps), le = rest - k * W;
          if (le < 2 * step && le > eps) continue;
          if (k === 0 && !(xl + le > xs + step)) continue;
          /** @type {{x: number, r: number, w: number, n: number}[]} */ const pieces = [{ x: xs, r, w: fl, n: lhRows }];
          if (k > 0) pieces.push({ x: xl, r: r + lhRows, w: W, n: k * lhRows });
          if (le > eps) pieces.push({ x: xl, r: r + lhRows * (1 + k), w: le, n: lhRows });
          if (pieces.length < 2) continue;
          if (pieces.every(q => free(q.x, q.x + q.w, q.r, q.n))) consider(pieces, true, WRAP_PENALTY, null);
        }
      }, 8);
      if (!best) { out.failed.push(s); continue; }
      const b = /** @type {NonNullable<typeof best>} */ (best);
      for (const q of b.pieces) for (let k = q.r; k < q.r + q.n; k++) rowsOf(k).push([q.x, q.x + q.w]);
      prevRow = b.pieces[0].r; prevX = b.pieces[0].x;
      out.placed.push({ s, b });
    }
    return out;
  };

  let overflowed = totalArea > available + eps;
  let result = run(overflowed);
  if (result.failed.length && !overflowed) { overflowed = true; result = run(true); }
  for (const f of result.failed) unplaced.push({ passage: f.it.passage, reason: 'no free place in document order', area: f.it.area });
  const bottom = B.y + B.h;
  const placed = result.placed.map(({ s, b }) => {
    const pieces = b.pieces.map(/** @param {any} q */ q => ({ x: q.x / aspect, y: B.y + q.r * step, w: q.w / aspect, h: q.n * step }));
    const x0 = Math.min(...pieces.map(q => q.x)), y0 = Math.min(...pieces.map(q => q.y));
    const x1 = Math.max(...pieces.map(q => q.x + q.w)), y1 = Math.max(...pieces.map(q => q.y + q.h));
    const first = b.shape ? Math.abs(Math.log(s.it.shape / (b.pieces[0].w / (b.pieces[0].n * step)))) : 0;
    return { passage: s.it.passage, pieces, roi: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, midY: b.mid, targetY: s.ty, distance: b.cost, reshaped: b.wrapped || first > 0.05, wrapped: b.wrapped, overflows: y1 > bottom + eps };
  }).sort((a, b) => compareDocumentOrder(a.passage, b.passage));
  const greedy = { placed, total: placed.reduce((t, p) => t + p.distance, 0) };

  // The exact optimum for running text: the free space of the target area, read row by row (left to right, top to bottom), is a
  // tape; each scholion takes a stretch of the tape as long as its area, in document order, with gaps allowed.  Its shape is then
  // what text flowing along the tape makes: a first line from some point on, full lines, a last line to some point.  Which stretch
  // each scholion takes, to make the sum of the height differences smallest, is solved exactly by dynamic programming (it can be
  // best to push the first scholia up, so that the later ones fall nearer their lines).  The better of the two layouts is kept.
  /** @param {boolean} overflow */
  const tape = overflow => {
    const baseBottom = B.y + B.h;
    const cuts = [...new Set(Z.flatMap(r => [r.y, r.y + r.h]))].sort((p, q) => p - q);
    /** @type {TapeRow[]} */ const rows = [];
    for (let i = 0; i + 1 < cuts.length; i++) {
      const c0 = cuts[i], c1 = cuts[i + 1];
      if (c1 - c0 <= eps) continue;
      const free = runsAt(c0, c1, false);
      if (!free.length) continue;
      const n = Math.max(1, Math.round((c1 - c0) / LINE_HEIGHT));
      for (let k = 0; k < n; k++) rows.push({ y0: c0 + k * (c1 - c0) / n, h: (c1 - c0) / n, free });
    }
    if (overflow) {
      const base = buildTape(rows);
      let y = baseBottom, len = base.len; const need = len + totalArea * 1.05;
      while (len < need && y < 4) { rows.push({ y0: y, h: LINE_HEIGHT, free: [[lowest.x, lowest.x + lowest.w]] }); len += lowest.w * LINE_HEIGHT; y += LINE_HEIGHT; }
    }
    const tp = buildTape(rows);
    const starts = tapeStarts(tp, sized.map(q => q.A), sized.map(q => q.ty));
    if (!starts) return null;
    return sized.map((q, i) => tapePlacement(tp, q.it.passage, starts[i], q.A, q.ty, aspect, baseBottom));
  };
  const tapePlaced = tape(overflowed);
  if (tapePlaced) {
    const total = tapePlaced.reduce((t, p) => t + p.distance, 0);
    if (total < greedy.total - 1e-9) return { placed: tapePlaced.sort((p, q) => compareDocumentOrder(p.passage, q.passage)), unplaced, total, overflowed };
  }
  return { placed, unplaced, total: greedy.total, overflowed };
}

// --- the zone theory ---------------------------------------------------------------------------------

/** The share of the height of the *Iliad* block, from the top and from the bottom, whose lines have their scholia in the upper and the lower zone. */
export const ZONE_EDGE = 0.25;

/**
 * Which zone a scholion goes to under the zone theory, from the height of the first *Iliad* line it comments on within the *Iliad*
 * block: the top 25% gives the upper zone, the bottom 25% the lower zone, the middle 50% the exterior zone.
 * @param {number} y  The height of the middle of the line.
 * @param {{y: number, h: number}} iliad  The *Iliad* block.
 * @returns {'upper' | 'exterior' | 'lower'}
 */
export function zoneOf(y, iliad) {
  const f = (y - iliad.y) / iliad.h;
  return f < ZONE_EDGE - 1e-9 ? 'upper' : f > 1 - ZONE_EDGE + 1e-9 ? 'lower' : 'exterior';
}

/**
 * The zone theory: the scholion goes to the zone its *Iliad* line's place in the *Iliad* block decides (`zoneOf`).  The three zones
 * are read in a chain, as one tape of running text: the upper zone, then the exterior zone, then the lower zone, and below it.
 *  - Upper zone: the scholia follow one another in document order from the top-left corner, with no gaps.  If they are more than
 *    the zone holds, they flow on into the exterior zone, before any scholia of the exterior zone are added.
 *  - Exterior zone, and only there: the scholia are placed as in the proximity theory, after what flowed in from the upper zone:
 *    in document order, gaps allowed, so that the sum of the differences between the height of the middle of each scholion and
 *    of its line is smallest (solved exactly for running text).  If they are more than the zone holds, they flow on into the lower
 *    zone, before any scholia of the lower zone are added.
 *  - Lower zone: the scholia follow one another in document order from the start of the zone, or from where the exterior scholia
 *    ended, if they flowed in.  If they are more than the zone holds, they flow off its bottom, within its horizontal bounds.
 * @param {{passage: string, area: number, shape: number, target: {x: number, y: number}}[]} items  See `proximityItems`.
 * @param {{x: number, y: number, w: number, h: number}} iliad  The *Iliad* block.
 * @param {number} aspect  Width over height of the image in pixels.
 * @param {{upper: Box, exterior: Box, lower: Box}} zones  The three scholia zones of the page (`pageZones`).
 * @returns {{placed: {passage: string, zone: string, pieces: Box[], roi: Box, midY: number, targetY: number, distance: number, reshaped: boolean, wrapped: boolean, overflows: boolean}[], total: number, totalExterior: number, overflow: {upper: number, exterior: number, lower: number}}}  `overflow`: the area of the scholia of the upper and the exterior zone that flows on into the next zone, and the height by which those of the lower zone flow off its bottom (all as fractions of the image).
 * @typedef {{x: number, y: number, w: number, h: number}} Box
 */
export function zoneLayout(items, iliad, aspect, zones) {
  const names = /** @type {const} */ (['upper', 'exterior', 'lower']);
  const sorted = items.filter(it => it.area > 0).sort((a, b) => compareDocumentOrder(a.passage, b.passage));
  /** @type {TapeRow[]} */ const rows = [];
  /** @type {Record<string, {start: number, end: number}>} */ const span = {};   // where each zone is on the tape
  let at = 0;
  for (const name of names) {
    const z = zones[name], R = { x: z.x * aspect, y: z.y, w: z.w * aspect, h: z.h };
    const n = Math.max(1, Math.round(R.h / LINE_HEIGHT));
    for (let k = 0; k < n; k++) rows.push({ y0: R.y + k * R.h / n, h: R.h / n, free: [[R.x, R.x + R.w]] });
    span[name] = { start: at, end: at + R.w * R.h }; at += R.w * R.h;
  }
  const low = zones.lower, LR = { x: low.x * aspect, w: low.w * aspect, bottom: low.y + low.h };
  const area = (/** @type {{area: number}} */ it) => it.area * aspect;
  const totalArea = sorted.reduce((t, it) => t + area(it), 0);
  for (let len = at, y = LR.bottom; len < at + totalArea + LR.w * LINE_HEIGHT; len += LR.w * LINE_HEIGHT, y += LINE_HEIGHT) rows.push({ y0: y, h: LINE_HEIGHT, free: [[LR.x, LR.x + LR.w]] });
  const tape = buildTape(rows);
  const of = (/** @type {string} */ name) => sorted.filter(it => zoneOf(it.target.y, iliad) === name);
  /** @type {Record<string, number[]>} */ const starts = {};
  const upper = of('upper'), exterior = of('exterior'), lower = of('lower');
  // upper: from the start of the tape, no gaps
  let u = 0; starts.upper = upper.map(it => { const st = u; u += area(it); return st; });
  const upperEnd = u;
  // exterior: after what flowed in from the upper zone; kept inside the zone if it holds them
  const extAreas = exterior.map(area), extTy = exterior.map(it => it.target.y), extTotal = extAreas.reduce((t, a) => t + a, 0);
  const minStart = Math.max(span.exterior.start, upperEnd);
  starts.exterior = [];
  if (exterior.length) {
    const fit = minStart + extTotal <= span.exterior.end - 1e-9 ? tapeStarts(tape, extAreas, extTy, minStart, span.exterior.end) : null;
    starts.exterior = fit ?? tapeStarts(tape, extAreas, extTy, minStart) ?? (() => { let v = minStart; return extAreas.map(a => { const st = v; v += a; return st; }); })();
  }
  const extEnd = exterior.length ? Math.max(...starts.exterior.map((st, i) => st + extAreas[i])) : span.exterior.start;
  // lower: from the start of its zone, or after what flowed in from the exterior zone
  let v = Math.max(span.lower.start, extEnd); starts.lower = lower.map(it => { const st = v; v += area(it); return st; });
  const lowerEnd = v;
  /** @type {any[]} */ const placed = [];
  const zoneEnd = { upper: span.upper.end, exterior: span.exterior.end, lower: span.lower.end };
  for (const name of names) {
    const mine = name === 'upper' ? upper : name === 'exterior' ? exterior : lower;
    mine.forEach((it, i) => {
      const st = starts[name][i], p = tapePlacement(tape, it.passage, st, area(it), it.target.y, aspect, LR.bottom);
      placed.push({ ...p, zone: name, overflows: st + area(it) > zoneEnd[name] + 1e-9 });
    });
  }
  placed.sort((p, q) => compareDocumentOrder(p.passage, q.passage));
  const lowerPieces = placed.filter(p => p.zone === 'lower');
  return {
    placed,
    total: placed.reduce((t, p) => t + p.distance, 0),
    totalExterior: placed.filter(p => p.zone === 'exterior').reduce((t, p) => t + p.distance, 0),
    overflow: {
      upper: Math.max(0, upperEnd - span.upper.end) / aspect,
      exterior: exterior.length ? Math.max(0, extEnd - span.exterior.end) / aspect : 0,
      lower: lowerPieces.length ? Math.max(0, ...lowerPieces.map(p => p.roi.y + p.roi.h - LR.bottom)) : 0,
    },
  };
}
