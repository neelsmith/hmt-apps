// @ts-check
/**
 * Analysis of page layout (mise en page), `mep.html`: choosing the pages of the Venetus A to analyze, and sorting the regions of
 * a page into the *Iliad* text and the main scholia.  Pure functions; no DOM access.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { dseKey, passageKind } from './dse.js';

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
 * exterior side is the right; the zones of a verso are the mirror image (about the middle of the *Iliad* block).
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
 * @property {Rect} bounds    The smallest rectangle round the three scholia blocks, the *Iliad* block inside it.
 * @property {{x: number, y: number}[]} target  The outline of the target area, the three scholia blocks together: a C round the *Iliad* block.
 */

/**
 * The zones of a page, worked out from its *Iliad* block (the smallest rectangle round all its *Iliad* lines) with `ZONE_RATIOS`.  The
 * three scholia blocks together are the target area for the placing of scholia.
 * @param {Rect} iliad  The *Iliad* block.
 * @param {'right' | 'left'} side  The exterior side of the page.
 * @returns {PageZones}
 */
export function pageZones(iliad, side) {
  const R = ZONE_RATIOS, W = iliad.w, H = iliad.h;
  // worked out for the right side; the left is the mirror image about the middle of the Iliad block
  const exW = R.exteriorWidth * W, upH = R.upperHeight * H, loH = R.lowerHeight * H;
  const right = iliad.x + W + exW;                                   // outer edge of the exterior block
  /** @type {Rect} */ const exterior = { x: iliad.x + W, y: iliad.y, w: exW, h: H };
  /** @type {Rect} */ const upper = { x: iliad.x, y: iliad.y - upH, w: right - iliad.x, h: upH };
  /** @type {Rect} */ const lower = { x: iliad.x, y: iliad.y + H, w: right - iliad.x, h: loH };
  const pageTop = upper.y - R.pageTop * H, pageBottom = lower.y + lower.h + R.pageBottom * H;
  /** @type {Rect} */ const page = { x: iliad.x - R.pageInner * W, y: pageTop, w: (right + R.pageOuter * W) - (iliad.x - R.pageInner * W), h: pageBottom - pageTop };
  /** @type {Rect} */ const bounds = { x: iliad.x, y: upper.y, w: right - iliad.x, h: lower.y + lower.h - upper.y };
  const target = [
    { x: iliad.x, y: upper.y }, { x: right, y: upper.y }, { x: right, y: lower.y + lower.h }, { x: iliad.x, y: lower.y + lower.h },
    { x: iliad.x, y: iliad.y + H }, { x: iliad.x + W, y: iliad.y + H }, { x: iliad.x + W, y: iliad.y }, { x: iliad.x, y: iliad.y },
  ];
  if (side === 'right') return { side, page, iliad, upper, exterior, lower, bounds, target };
  const cx = iliad.x + W / 2;
  /** @param {Rect} r @returns {Rect} */
  const mirror = r => ({ x: 2 * cx - (r.x + r.w), y: r.y, w: r.w, h: r.h });
  return {
    side, page: mirror(page), iliad, upper: mirror(upper), exterior: mirror(exterior), lower: mirror(lower), bounds: mirror(bounds),
    target: target.map(pt => ({ x: 2 * cx - pt.x, y: pt.y })),
  };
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
 * What the proximity model needs to place each main scholion of a page: its area, its shape, and the point it should be close to.
 * The area is the area of the rectangles the scholion occupies on the page (the trimmed pieces, so a scholion shared by two
 * rectangles counts both; see `trimScholia`).  The shape (width over height, in pixels) is that of the rectangle the scholion is
 * indexed with.  The target is the middle of the *Iliad* line the scholion comments on (the mean of the middles of the lines, if it
 * comments on several that are on the page).  A scholion that comments on no *Iliad* line of the page is left out.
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
  /** @type {{passage: string, area: number, shape: number, target: {x: number, y: number}}[]} */ const items = [];
  /** @type {{passage: string, reason: string}[]} */ const unplaced = [];
  for (const [key, regions] of byScholion(indexed)) {
    const passage = regions[0].passage;
    const here = refsOf(passage).map(ref => centre.get(ref)).filter(c => !!c);
    if (!here.length) { unplaced.push({ passage, reason: 'comments on no Iliad line of this page' }); continue; }
    const box = /** @type {{x: number, y: number, w: number, h: number}} */ (boundingRoi(regions.map(r => r.roi)));
    const area = (trimmedBy.get(key) ?? regions).reduce((s, r) => s + r.roi.w * r.roi.h, 0);
    const target = { x: here.reduce((s, c) => s + /** @type {any} */ (c).x, 0) / here.length, y: here.reduce((s, c) => s + /** @type {any} */ (c).y, 0) / here.length };
    items.push({ passage, area, shape: (box.w * aspect) / box.h, target });
  }
  return { items, unplaced };
}

/** The narrowest a reflowed scholion may be: width over height. */
export const MIN_SHAPE = 0.4;
/** Each reflow step makes the block this much narrower (and taller), keeping its area. */
export const SHAPE_STEP = 1.6;
/** Distance cost of reshaping, per unit of ln(indexed shape / chosen shape), in image heights: the indexed shape is preferred. */
export const SHAPE_PENALTY = 0.03;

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

/**
 * Place each scholion where the proximity theory puts it: as close as possible to its *Iliad* line, within the bounds (the target
 * area for scholia, not the whole page: scholia stay within it under every theory), outside the *Iliad* area, and **never overlapping
 * another scholion**, and **in document order**: reading the page, a scholion comes after the ones before it in the document (see
 * `compareDocumentOrder`), that is, it lies entirely below them, or in the same rows and to their right.  Each scholion gets one rectangle of its area; the theory does not fix its shape, so the indexed shape is preferred but the block may be reflowed narrower and taller (down to `MIN_SHAPE`, each step costing `SHAPE_PENALTY`) when that puts it closer or lets it fit at all; its distance from the line is that between the middle
 * of the rectangle and the target, measured in pixels.  This is an optimisation: place as many scholia as possible, and among those
 * layouts the one with the smallest total distance.  It is solved heuristically: several orders (from the top of the page down by
 * target, largest first, and a few fixed shuffles) are tried; in each, scholia are put in turn at the free place nearest their
 * target (every position tried on a grid of `step`, in image heights), then every scholion is re-placed in turn, given all the
 * others, while that shortens its distance.  The best result is kept.  A scholion for which no free place is left is not placed;
 * so is one too large for the bounds.  (Blocks left unplaced do not take part in the order.)
 * @param {{passage: string, area: number, shape: number, target: {x: number, y: number}}[]} items  See `proximityItems`.
 * @param {{x: number, y: number, w: number, h: number}} area  The *Iliad* area: nothing is placed on it.
 * @param {number} aspect  Width over height of the image in pixels.
 * @param {{x: number, y: number, w: number, h: number}} bounds  Where scholia may be placed (the bounds of the target area; the *Iliad* area inside them is excluded).
 * @param {number} [step]
 * @returns {{placed: {passage: string, roi: {x: number, y: number, w: number, h: number}, distance: number, reshaped: boolean}[], unplaced: {passage: string, reason: string}[]}}
 */
export function proximityLayout(items, area, aspect, bounds, step = 0.004) {
  // work in a space with the image height as 1 and the width `aspect`, so that distances are the same in both directions
  /** @typedef {{x: number, y: number, w: number, h: number}} Box */
  const eps = 1e-9;
  /** @type {Box} */ const iliad = { x: area.x * aspect, y: area.y, w: area.w * aspect, h: area.h };
  const B = { x: bounds.x * aspect, y: bounds.y, w: bounds.w * aspect, h: bounds.h };
  const hit = (/** @type {Box} */ a, /** @type {Box} */ b) => a.x < b.x + b.w - eps && a.x + a.w > b.x + eps && a.y < b.y + b.h - eps && a.y + a.h > b.y + eps;
  const above = (/** @type {Box} */ a, /** @type {Box} */ b) => a.y + a.h <= b.y + eps;
  /** a reads before b: entirely above it, or in the same rows and entirely to its left */
  const before = (/** @type {Box} */ a, /** @type {Box} */ b) => above(a, b) || (!above(b, a) && a.x + a.w <= b.x + eps);
  const unplaced = [];
  const sized = [];
  for (const it of items) {
    const areaP = it.area * aspect;
    // the theory fixes the area, not the shape: the indexed shape is preferred, but a block may be reflowed narrower and taller
    // (never wider than it was indexed, never narrower than MIN_SHAPE), each step away from the indexed shape costing a little distance
    const shapes = [];
    if (areaP > 0) for (let f = 1; it.shape / f >= MIN_SHAPE - eps || f === 1; f *= SHAPE_STEP) {
      const sh = Math.max(it.shape / f, f === 1 ? 0 : MIN_SHAPE), h = Math.sqrt(areaP / sh), w = sh * h;
      if (w <= B.w + eps && h <= B.h + eps) shapes.push({ w, h, pen: SHAPE_PENALTY * Math.log(it.shape / sh) });
      if (f > 1e6) break;
    }
    if (!shapes.length) unplaced.push({ passage: it.passage, reason: 'too large for the target area' });
    else sized.push({ it, shapes, tx: it.target.x * aspect, ty: it.target.y, idx: 0 });
  }
  sized.sort((a, b) => compareDocumentOrder(a.it.passage, b.it.passage));
  sized.forEach((s, i) => { s.idx = i; });
  /** the position nearest to the target (over all the shapes, with the penalty for reshaping) that is clear of the *Iliad* area and in document order with the blocks placed (`idx` is set on those), or null */
  const search = (/** @type {typeof sized[0]} */ s, /** @type {(Box & {idx?: number})[]} */ avoid) => {
    /** @type {{cx: number, cy: number, w: number, h: number, d: number, score: number} | null} */ let best = null;
    for (const { w, h, pen } of s.shapes) {
      let bestD = best ? Math.max(0, best.score - pen) ** 2 : Infinity, found = null;
      for (let cy = B.y + h / 2; cy <= B.y + B.h - h / 2 + eps; cy += step) {
        const dy = (cy - s.ty) * (cy - s.ty);
        if (dy >= bestD) continue;
        for (let cx = B.x + w / 2; cx <= B.x + B.w - w / 2 + eps; cx += step) {
          const d = dy + (cx - s.tx) * (cx - s.tx);
          if (d >= bestD) continue;
          const r = { x: cx - w / 2, y: cy - h / 2, w, h };
          if (avoid.some(o => o.idx === undefined ? hit(r, o) : s.idx > o.idx ? !before(o, r) : !before(r, o))) continue;
          bestD = d; found = { cx, cy };
        }
      }
      if (found) { const d = Math.sqrt(bestD); best = { cx: found.cx, cy: found.cy, w, h, d, score: d + pen }; }
    }
    return best;
  };
  const boxOf = (/** @type {typeof sized[0]} */ s, /** @type {{cx: number, cy: number, w: number, h: number}} */ f) => ({ x: f.cx - f.w / 2, y: f.cy - f.h / 2, w: f.w, h: f.h, idx: s.idx });
  const cost = (/** @type {Map<any, any>} */ m, /** @type {number} */ n) => [n - m.size, [...m.values()].reduce((t, f) => t + f.score, 0)];
  const better = (/** @type {number[]} */ a, /** @type {number[]} */ b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1] - 1e-9);
  /** greedy placement in the given order; blocks never overlap each other or the Iliad area */
  const greedy = (/** @type {typeof sized} */ order) => {
    /** @type {Map<any, any>} */ const m = new Map();
    const taken = [iliad];
    for (const s of order) { const f = search(s, taken); if (f) { m.set(s, f); taken.push(boxOf(s, f)); } }
    return m;
  };
  /** re-place each block in turn at its best position given all the others; repeat while the total distance falls */
  const refine = (/** @type {Map<any, any>} */ m) => {
    for (let pass = 0; pass < 3; pass++) {
      let changed = false;
      for (const s of sized) {
        const cur = m.get(s);
        const others = [iliad, ...[...m].filter(([k]) => k !== s).map(([k, f]) => boxOf(k, f))];
        const f = search(s, others);
        if (f && (!cur || f.score < cur.score - 1e-9)) { m.set(s, f); changed = true; }
      }
      if (!changed) break;
    }
    return m;
  };
  // several orders (the scholia order along the page, largest first, and a few fixed shuffles); keep the layout that places the most blocks and, among those, has the smallest total distance to the targets
  const byTarget = [...sized].sort((a, b) => a.ty - b.ty || a.tx - b.tx || a.it.passage.localeCompare(b.it.passage));
  const bySize = [...sized].sort((a, b) => b.it.area - a.it.area || a.it.passage.localeCompare(b.it.passage));
  const orders = [sized, byTarget, bySize];
  let seed = 12345;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  for (let k = 0; k < 4; k++) { const o = [...byTarget]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } orders.push(o); }
  /** @type {Map<any, any> | null} */ let bestMap = null; let bestCost = [Infinity, Infinity];
  for (const o of orders) {
    const m = refine(greedy(o)), c = cost(m, sized.length);
    if (!bestMap || better(c, bestCost)) { bestMap = m; bestCost = c; }
  }
  const placed = [];
  for (const s of byTarget) {
    const f = bestMap && bestMap.get(s);
    if (!f) { unplaced.push({ passage: s.it.passage, reason: 'no free place in the target area in document order' }); continue; }
    const r = boxOf(s, f);
    placed.push({ passage: s.it.passage, roi: { x: r.x / aspect, y: r.y, w: r.w / aspect, h: r.h }, distance: f.d, reshaped: f.w / f.h < s.it.shape * (1 - 1e-6) });
  }
  return { placed, unplaced };
}
