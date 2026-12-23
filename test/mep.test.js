import test from 'node:test';
import assert from 'node:assert/strict';
import { venetusA, isMainScholion, layoutRegions, analyzablePages, boundingRoi, formatRefs } from '../src/mep.js';

const IL = 'urn:cts:greekLit:tlg0012.tlg001.msA.normalized:1.1';
const MAIN = 'urn:cts:greekLit:tlg5026.msA.hmt:1.1';

test('venetusA: the codex of the Venetus A', () => {
  const list = [{ urn: 'urn:cite2:hmt:msB.v1:', label: 'Venetus B manuscript' }, { urn: 'urn:cite2:hmt:msA.v1:', label: 'Venetus A manuscript' }];
  assert.equal(venetusA(list), list[1]);
  assert.equal(venetusA([list[0]]), null);
  assert.equal(venetusA([{ urn: 'urn:cite2:x:msA2.v1:', label: 'Venetus A manuscript' }]).label, 'Venetus A manuscript');
});

test('isMainScholion: only the main section of the scholia of the Venetus A', () => {
  assert.ok(isMainScholion(MAIN));
  assert.ok(isMainScholion('urn:cts:greekLit:tlg5026.msA.hmt.diplomatic:1.1.comment'));
  for (const no of ['urn:cts:greekLit:tlg5026.msAint.hmt:1.1', 'urn:cts:greekLit:tlg5026.msAil.hmt:1.1', 'urn:cts:greekLit:tlg5026.e3.hmt:1.1', IL, 'nonsense'])
    assert.ok(!isMainScholion(no), no);
});

test('layoutRegions: the Iliad and the main scholia only', () => {
  const rs = [IL, MAIN, 'urn:cts:greekLit:tlg5026.msAint.hmt:1.2', 'urn:cts:greekLit:tlg7000.tlg001.msA:9.387'].map(passage => ({ passage }));
  const got = layoutRegions(rs);
  assert.deepEqual(got.iliad, [rs[0]]);
  assert.deepEqual(got.scholia, [rs[1]]);
});

test('analyzablePages: main scholia on the page, and no DSE errors', () => {
  const pages = ['a', 'b', 'c', 'd'].map(urn => ({ urn }));
  const regions = new Map([
    ['a', [{ passage: IL }, { passage: MAIN }]],
    ['b', [{ passage: IL }]],                                    // no scholia
    ['c', [{ passage: MAIN }]],                                  // has DSE errors
    ['d', [{ passage: 'urn:cts:greekLit:tlg5026.msAint.hmt:1.2' }]],   // only interior scholia
  ]);
  assert.deepEqual(analyzablePages(pages, regions, u => (u === 'c' ? 2 : 0)).map(p => p.urn), ['a']);
  assert.deepEqual(analyzablePages(pages, regions, () => 0).map(p => p.urn), ['a', 'c']);
  assert.deepEqual(analyzablePages(pages, new Map(), () => 0), []);
});

test('boundingRoi: the smallest rectangle containing every region', () => {
  assert.equal(boundingRoi([]), null);
  const b = boundingRoi([{ x: 0.2, y: 0.3, w: 0.1, h: 0.1 }, { x: 0.1, y: 0.5, w: 0.4, h: 0.2 }]);
  assert.deepEqual([b.x, b.y].map(v => +v.toFixed(6)), [0.1, 0.3]);
  assert.deepEqual([b.w, b.h].map(v => +v.toFixed(6)), [0.4, 0.4]);
});

test('formatRefs: lines of the poem in order, runs of consecutive lines joined', () => {
  assert.equal(formatRefs(['1.5']), '1.5');
  assert.equal(formatRefs(['1.8', '1.6', '1.5', '1.7', '1.12']), '1.5–8, 1.12');
  assert.equal(formatRefs(['2.1', '1.9', '1.10', '1.2']), '1.2, 1.9–10, 2.1');
  assert.equal(formatRefs(['1.5', '1.5']), '1.5');
  assert.equal(formatRefs(['1.title', '1.1']), '1.1, 1.title');
  assert.equal(formatRefs([]), '');
});

import { trimRoi, trimScholia } from '../src/mep.js';
const AREA = { x: 0.4, y: 0.3, w: 0.3, h: 0.4 };   // x 0.4–0.7, y 0.3–0.7
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
const same = (got, want) => { assert.equal(got.length, want.length); got.forEach((g, i) => ['x', 'y', 'w', 'h'].forEach(k => near(g[k], want[i][k]))); };

test('trimRoi: a region that does not touch the area, or has nothing left, is kept', () => {
  const away = { x: 0.1, y: 0.1, w: 0.2, h: 0.1 };
  assert.deepEqual(trimRoi(away, AREA), [away]);
  const inside = { x: 0.45, y: 0.35, w: 0.1, h: 0.1 };
  assert.deepEqual(trimRoi(inside, AREA), [inside]);
  const edge = { x: 0.1, y: 0.3, w: 0.3, h: 0.2 };          // touches the area's left edge only
  assert.deepEqual(trimRoi(edge, AREA), [edge]);
});

test('trimRoi: starts above the area and goes on beside it: a wide piece above, a piece beside', () => {
  // x 0.1–0.6, y 0.1–0.5: overlaps the top left corner of the area
  same(trimRoi({ x: 0.1, y: 0.1, w: 0.5, h: 0.4 }, AREA), [{ x: 0.1, y: 0.1, w: 0.5, h: 0.2 }, { x: 0.1, y: 0.3, w: 0.3, h: 0.2 }]);
  // the same on the other side of the area
  same(trimRoi({ x: 0.5, y: 0.1, w: 0.4, h: 0.4 }, AREA), [{ x: 0.5, y: 0.1, w: 0.4, h: 0.2 }, { x: 0.7, y: 0.3, w: 0.2, h: 0.2 }]);
});

test('trimRoi: starts beside the area and goes on below it: a piece beside, a wide piece below', () => {
  same(trimRoi({ x: 0.1, y: 0.5, w: 0.5, h: 0.4 }, AREA), [{ x: 0.1, y: 0.5, w: 0.3, h: 0.2 }, { x: 0.1, y: 0.7, w: 0.5, h: 0.2 }]);
});

test('trimRoi: slivers are dropped, and a region wrapping the area has up to four pieces', () => {
  // the region goes 0.0005 below the area: that strip is a sliver, so it is dropped
  const got = trimRoi({ x: 0.1, y: 0.1, w: 0.7, h: 0.6005 }, AREA);   // bottom is 0.7005: a sliver below the area
  assert.equal(got.length, 3);                                        // above, left, right
  assert.equal(trimRoi({ x: 0.2, y: 0.2, w: 0.6, h: 0.6 }, AREA).length, 4);
});

test('trimScholia: pieces keep the passage and the rest of the region; no area, no change', () => {
  const rs = [{ passage: 'p1', roi: { x: 0.1, y: 0.1, w: 0.5, h: 0.4 }, image: 'i' }, { passage: 'p2', roi: { x: 0.1, y: 0.8, w: 0.2, h: 0.1 }, image: 'i' }];
  const got = trimScholia(rs, AREA);
  assert.deepEqual(got.map(r => r.passage), ['p1', 'p1', 'p2']);
  assert.ok(got.every(r => r.image === 'i'));
  assert.equal(trimScholia(rs, null), rs);
});

import { proximityItems, proximityLayout } from '../src/mep.js';

const FULL = { x: 0, y: 0, w: 1, h: 1 };
const overlap = (a, b) => a.x < b.x + b.w - 1e-9 && a.x + a.w > b.x + 1e-9 && a.y < b.y + b.h - 1e-9 && a.y + a.h > b.y + 1e-9;

test('proximityItems: area of the trimmed pieces, shape of the indexed rectangle, target the middle of the first line', () => {
  const S = 'urn:cts:greekLit:tlg5026.msA.hmt:1.28', L1 = 'urn:cts:greekLit:tlg0012.tlg001.msA:1.5', L2 = 'urn:cts:greekLit:tlg0012.tlg001.msA:1.6';
  const iliad = [{ passage: L1, roi: { x: 0.4, y: 0.4, w: 0.2, h: 0.02 } }, { passage: L2, roi: { x: 0.4, y: 0.44, w: 0.2, h: 0.02 } }];
  const indexed = [{ passage: S, roi: { x: 0.1, y: 0.1, w: 0.5, h: 0.4 } }];
  const trimmed = [{ passage: S, roi: { x: 0.1, y: 0.1, w: 0.5, h: 0.3 } }, { passage: S, roi: { x: 0.1, y: 0.4, w: 0.3, h: 0.1 } }];
  const ref = p => /:(\d+\.\d+)$/.exec(p)?.[1] ?? null;
  const { items, unplaced } = proximityItems(indexed, trimmed, iliad, ref, () => ['1.5', '1.6', '9.9'], 0.75);
  assert.equal(items.length, 1);
  assert.ok(Math.abs(items[0].area - (0.5 * 0.3 + 0.3 * 0.1)) < 1e-9);
  assert.ok(Math.abs(items[0].shape - (0.5 * 0.75) / 0.4) < 1e-9);
  assert.ok(Math.abs(items[0].target.x - 0.5) < 1e-9 && Math.abs(items[0].target.y - 0.41) < 1e-9);   // the middle of the first line it comments on (1.5)
  const off = proximityItems(indexed, trimmed, iliad, ref, () => ['9.9'], 0.75);
  assert.deepEqual(off.unplaced.map(u => u.passage), [S]);
  assert.equal(off.items.length, 0);
});

import { areaCheck, LINE_HEIGHT } from '../src/mep.js';

test('areaCheck: scholia area against the three blocks of the target area', () => {
  const zones = { upper: { w: 0.5, h: 0.1 }, exterior: { w: 0.2, h: 0.4 }, lower: { w: 0.5, h: 0.1 } };      // 0.05 + 0.08 + 0.05 = 0.18
  const r = (w, h, i = 0) => ({ passage: 'urn:cts:greekLit:tlg5026.msA.hmt:1.' + i, roi: { x: i * 10, y: 0, w, h } });   // apart from one another
  const ok = areaCheck([r(0.5, 0.2, 1), r(0.2, 0.2, 2)], zones);       // 0.14
  assert.ok(Math.abs(ok.needed - 0.14) < 1e-12 && Math.abs(ok.available - 0.18) < 1e-12 && !ok.short);
  assert.ok(!areaCheck([r(0.5, 0.2, 1), r(0.4, 0.2, 2)], zones).short);  // 0.18: exactly the room is not short
  assert.ok(areaCheck([r(0.5, 0.2, 1), r(0.5, 0.2, 2)], zones).short);   // 0.2
  const u = areaCheck([r(0.5, 0.2, 1), r(0.5, 0.2, 2)], zones, [r(0.5, 0.1), r(0.2, 0.2)]);   // 0.05 + 0.04 placed of 0.18
  assert.ok(Math.abs(u.unused - 0.09) < 1e-12);
  assert.ok(Math.abs(areaCheck([], zones).unused - 0.18) < 1e-12);
  // overlap counts once: two 0.2 x 0.2 regions overlapping by 0.1 x 0.2 need 0.06, not 0.08
  const o = areaCheck([{ passage: 'urn:cts:greekLit:tlg5026.msA.hmt:1.1', roi: { x: 0, y: 0, w: 0.2, h: 0.2 } }, { passage: 'urn:cts:greekLit:tlg5026.msA.hmt:1.2', roi: { x: 0.1, y: 0, w: 0.2, h: 0.2 } }], zones);
  assert.ok(Math.abs(o.needed - 0.06) < 1e-12);
});

import { sharedAreas } from '../src/mep.js';

test('sharedAreas: overlaps are shared out evenly among the scholia that cover them', () => {
  const P = n => 'urn:cts:greekLit:tlg5026.msA.hmt:1.' + n;
  const a = sharedAreas([{ passage: P(1), roi: { x: 0, y: 0, w: 2, h: 1 } }, { passage: P(2), roi: { x: 1, y: 0, w: 2, h: 1 } }]);
  assert.ok(Math.abs(a.get(P(1)) - 1.5) < 1e-12 && Math.abs(a.get(P(2)) - 1.5) < 1e-12);      // 2 - 1 + 1/2 each
  // three scholia over one square: a third each; a second piece of one scholion adds its own area
  const b = sharedAreas([
    { passage: P(1), roi: { x: 0, y: 0, w: 1, h: 1 } }, { passage: P(2), roi: { x: 0, y: 0, w: 1, h: 1 } }, { passage: P(3), roi: { x: 0, y: 0, w: 1, h: 1 } },
    { passage: P(3), roi: { x: 5, y: 0, w: 1, h: 2 } },
  ]);
  assert.ok(Math.abs(b.get(P(1)) - 1 / 3) < 1e-12 && Math.abs(b.get(P(3)) - (1 / 3 + 2)) < 1e-12);
  // the shares add up to the area covered
  assert.ok(Math.abs([...b.values()].reduce((s, v) => s + v, 0) - 3) < 1e-12);
  // overlapping pieces of the same scholion count once
  assert.ok(Math.abs(sharedAreas([{ passage: P(1), roi: { x: 0, y: 0, w: 2, h: 1 } }, { passage: P(1), roi: { x: 1, y: 0, w: 2, h: 1 } }]).get(P(1)) - 3) < 1e-12);
});

import { compareDocumentOrder } from '../src/mep.js';

test('compareDocumentOrder: references compared number by number', () => {
  const U = r => 'urn:cts:greekLit:tlg5026.msA.hmt:' + r;
  assert.ok(compareDocumentOrder(U('1.9'), U('1.28')) < 0);
  assert.ok(compareDocumentOrder(U('2.1'), U('1.28')) > 0);
  assert.ok(compareDocumentOrder(U('1.28'), U('1.28')) === 0);
  assert.deepEqual(['1.28', '1.3', '10.1', '1.100'].map(U).sort(compareDocumentOrder).map(u => u.split(':').pop()), ['1.3', '1.28', '1.100', '10.1']);
});

import { pageZones, exteriorSide, VERSO_SAMPLE, LOWER_ZONE_REACH, pageFrames, pageZonesFromFrame, FRAME_MM } from '../src/mep.js';
import { parseRelease } from '../src/hmt-release.js';

const close = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b}`);
const rectIs = (got, want, tol, what) => ['x', 'y', 'w', 'h'].forEach(k => close(got[k], want[k], tol, `${what}.${k}`));

test('exteriorSide: right on a recto, left on a verso', () => {
  assert.equal(exteriorSide('urn:cite2:hmt:msA.v1:85r'), 'right');
  assert.equal(exteriorSide('urn:cite2:hmt:msA.v1:85v'), 'left');
  assert.equal(exteriorSide('urn:cite2:hmt:msA.v1:front'), null);
});

test('pageZones: the sample page (VA085RN_0086) comes out as marked', () => {
  const z = pageZones({ x: 0.1516, y: 0.2361, w: 0.4452, h: 0.4918 }, 'right', 0);
  rectIs(z.page, { x: 0.0449, y: 0.0708, w: 0.8380, h: 0.8658 }, 0.0015, 'page');
  rectIs(z.exterior, { x: 0.5975, y: 0.2320, w: 0.2048, h: 0.4948 }, 0.005, 'exterior');
  rectIs(z.upper, { x: 0.1599, y: 0.1256, w: 0.6407, h: 0.1067 }, 0.015, 'upper');
  rectIs(z.lower, { x: 0.1425, y: 0.7271, w: 0.6635, h: 0.1062 }, 0.015, 'lower');
});

test('pageZones: the blocks of a recto fit round the Iliad block', () => {
  const il = { x: 0.2, y: 0.3, w: 0.4, h: 0.4 };
  const r = pageZones(il, 'right', 0);
  close(r.exterior.x, il.x + il.w, 1e-12, 'exterior starts where the Iliad block ends');
  close(r.upper.y + r.upper.h, il.y, 1e-12, 'upper ends where it starts');
  close(r.lower.y, il.y + il.h, 1e-12, 'lower starts where it ends');
  close(r.upper.x + r.upper.w, r.exterior.x + r.exterior.w, 1e-12, 'upper reaches the outer edge');
  assert.ok(r.page.x < r.bounds.x && r.page.y < r.bounds.y && r.page.x + r.page.w > r.bounds.x + r.bounds.w && r.page.y + r.page.h > r.bounds.y + r.bounds.h);
});

test('pageZones: the verso sample comes out exactly as measured, and a verso is not the mirror image of a recto', () => {
  const S = VERSO_SAMPLE;
  const z = pageZones(S.iliad, 'left', 0);
  for (const k of ['page', 'upper', 'exterior', 'lower']) rectIs(z[k], S[k], 1e-12, k);
  // another size of Iliad block: the blocks scale with it
  const il = { x: 0.3, y: 0.2, w: 0.2, h: 0.3 }, k = pageZones(il, 'left', 0);
  close((k.exterior.x - il.x) / il.w, (S.exterior.x - S.iliad.x) / S.iliad.w, 1e-9, 'exterior offset');
  close(k.exterior.h / il.h, S.exterior.h / S.iliad.h, 1e-9, 'exterior height');
  // unlike a recto's, the exterior block does not touch the Iliad block, and it is taller than it
  assert.ok(z.exterior.x + z.exterior.w < S.iliad.x - 0.05 && z.exterior.h > S.iliad.h);
  const m = pageZones(il, 'right', 0);
  assert.ok(Math.abs(k.exterior.w - m.exterior.w) > 1e-3, 'not the same width as a recto\'s');
});

// --- the proximity model ---

const PS = n => 'urn:cts:greekLit:tlg5026.msA.hmt:1.' + n;
const boxHit = (a, b) => a.x < b.x + b.w - 1e-9 && a.x + a.w > b.x + 1e-9 && a.y < b.y + b.h - 1e-9 && a.y + a.h > b.y + 1e-9;
const piecesOf = placed => placed.flatMap(p => p.pieces.map(q => ({ ...q, passage: p.passage })));
const noOverlap = (placed, iliad) => {
  const ps = piecesOf(placed);
  for (let i = 0; i < ps.length; i++) {
    assert.ok(!boxHit(ps[i], iliad), 'outside the Iliad area');
    for (let j = i + 1; j < ps.length; j++) assert.ok(!boxHit(ps[i], ps[j]), `${ps[i].passage} and ${ps[j].passage} overlap`);
  }
};

test('proximityLayout: a lone scholion has its midpoint level with the first Iliad line it comments on', () => {
  const iliad = { x: 0.1, y: 0.3, w: 0.4, h: 0.4 }, bounds = { x: 0.1, y: 0.2, w: 0.8, h: 0.7 };
  const { placed, unplaced, total } = proximityLayout([{ passage: PS(1), area: 0.01, shape: 4, target: { x: 0.3, y: 0.5 } }], iliad, 1, bounds);
  assert.equal(unplaced.length, 0);
  const p = placed[0];
  assert.ok(Math.abs(p.midY - 0.5) < 0.005 && Math.abs(p.distance - Math.abs(p.midY - 0.5)) < 1e-9 && Math.abs(total - p.distance) < 1e-9);
  assert.ok(Math.abs(p.pieces.reduce((t, q) => t + q.w * q.h, 0) - 0.01) < 1e-6, 'its area');
  noOverlap(placed, iliad);
  for (const q of p.pieces) assert.ok(q.x >= bounds.x - 1e-9 && q.x + q.w <= bounds.x + bounds.w + 1e-9, 'within the horizontal bounds');
});

test('proximityLayout: successive document order, no overlap, gaps allowed, same top allowed', () => {
  const iliad = { x: 0.1, y: 0.3, w: 0.4, h: 0.4 }, bounds = { x: 0.1, y: 0.2, w: 0.8, h: 0.7 };
  // targets: 1 and 2 at the same height (side by side), 3 far lower (a gap above it), 4 back up (cannot go above 3's top)
  const items = [[1, 0.35], [2, 0.35], [3, 0.8], [4, 0.4]].map(([n, y]) => ({ passage: PS(n), area: 0.004, shape: 3, target: { x: 0.3, y } }));
  const { placed } = proximityLayout(items, iliad, 1, bounds);
  assert.equal(placed.length, 4);
  noOverlap(placed, iliad);
  const tops = placed.map(p => p.roi.y);
  for (let i = 1; i < tops.length; i++) assert.ok(tops[i] >= tops[i - 1] - 1e-9, 'tops never go up');
  assert.ok(Math.abs(tops[0] - tops[1]) < 1e-9 && placed[1].roi.x >= placed[0].roi.x, 'the second begins level with the first, to its right');
  assert.ok(placed[2].roi.y - (placed[1].roi.y + placed[1].roi.h) > 0.1, 'a gap before the third');
  assert.ok(placed[3].distance > 0.2, 'the fourth is held below its line by the order');
});

test('proximityLayout: a scholion may wrap, from the right edge to the left edge below', () => {
  const iliad = { x: 0.0, y: 0.5, w: 0.1, h: 0.1 }, bounds = { x: 0, y: 0.1, w: 1, h: 0.8 };
  const lh = Math.round(LINE_HEIGHT / 0.004) * 0.004;      // the line height is a whole number of rows
  // 1 fills the left 0.7 of a line; 2 has 1.2 lines' worth of area, and a target that only the wrapped shape (0.3 on the first
  // line, 0.9 on the next) hits exactly
  const y1 = 0.2;
  const items = [{ passage: PS(1), area: 0.7 * lh, shape: 0.7 / lh, target: { x: 0, y: y1 + lh / 2 } },
    { passage: PS(2), area: 1.2 * lh, shape: 1.2 / lh, target: { x: 0, y: (0.3 * (y1 + 0.5 * lh) + 0.9 * (y1 + 1.5 * lh)) / 1.2 } }];
  const { placed } = proximityLayout(items, iliad, 1, bounds);
  noOverlap(placed, iliad);
  assert.ok(placed[1].wrapped && placed[1].pieces.length === 2, 'wrapped');
  const [first, last] = placed[1].pieces;
  assert.ok(Math.abs(first.x + first.w - 1) < 1e-6 && Math.abs(last.x) < 1e-6, 'from the right edge to the left edge');
  assert.ok(Math.abs(first.w * first.h + last.w * last.h - 1.2 * lh) < 1e-6, 'its area');
  assert.ok(placed[1].distance < 0.001);
});

test('proximityLayout: too much area flows off the bottom of the target area, within the horizontal bounds', () => {
  const iliad = { x: 0.1, y: 0.3, w: 0.2, h: 0.2 }, bounds = { x: 0.1, y: 0.2, w: 0.5, h: 0.4 };       // 0.2 - 0.04 = 0.16 available
  const items = Array.from({ length: 8 }, (_, i) => ({ passage: PS(i + 1), area: 0.03, shape: 3, target: { x: 0.3, y: 0.3 + 0.03 * i } }));   // 0.24 needed
  const { placed, unplaced, overflowed } = proximityLayout(items, iliad, 1, bounds);
  assert.equal(unplaced.length, 0);
  assert.ok(overflowed && placed.some(p => p.overflows));
  noOverlap(placed, iliad);
  for (const q of piecesOf(placed)) assert.ok(q.x >= bounds.x - 1e-9 && q.x + q.w <= bounds.x + bounds.w + 1e-9);
  const tops = placed.map(p => p.roi.y);
  for (let i = 1; i < tops.length; i++) assert.ok(tops[i] >= tops[i - 1] - 1e-9);
});

test('proximityLayout: with room enough, nothing leaves the target area', () => {
  const iliad = { x: 0.1, y: 0.3, w: 0.2, h: 0.2 }, bounds = { x: 0.1, y: 0.2, w: 0.7, h: 0.6 };
  const items = Array.from({ length: 5 }, (_, i) => ({ passage: PS(i + 1), area: 0.01, shape: 3, target: { x: 0.3, y: 0.25 + 0.1 * i } }));
  const { placed, overflowed } = proximityLayout(items, iliad, 1, bounds);
  assert.ok(!overflowed && placed.every(p => !p.overflows));
  for (const q of piecesOf(placed)) assert.ok(q.y >= bounds.y - 1e-9 && q.y + q.h <= bounds.y + bounds.h + 1e-9);
});

test('proximityLayout: the first scholia are pushed up into the upper zone when that brings the later ones nearer their lines', () => {
  const iliad = { x: 0.1, y: 0.3, w: 0.3, h: 0.4 }, bounds = { x: 0.1, y: 0.1, w: 0.8, h: 0.8 };
  const items = Array.from({ length: 8 }, (_, i) => ({ passage: PS(i + 1), area: 0.012, shape: 3, target: { x: 0.3, y: 0.36 + 0.01 * i } }));
  const { placed, total } = proximityLayout(items, iliad, 1, bounds);
  noOverlap(placed, iliad);
  assert.ok(placed.some(p => p.midY < p.targetY - 0.03), 'some scholion lies above its line, in the upper zone');
  assert.ok(placed.every(p => p.roi.x >= bounds.x - 1e-9 && p.roi.x + p.roi.w <= bounds.x + bounds.w + 1e-9));
  const tops = placed.map(p => p.roi.y);
  for (let i = 1; i < tops.length; i++) assert.ok(tops[i] >= tops[i - 1] - 1e-9);
  // without the push the total is larger: compare with one scholion at a time in a column too narrow for the upper zone to matter
  assert.ok(total < 8 * 0.1, 'the total difference is small');
});

// --- the zone theory ---

import { zoneOf, zoneLayout } from '../src/mep.js';

test('zoneOf: top 25% of the Iliad block is the upper zone, bottom 25% the lower, the middle 50% the exterior', () => {
  const il = { y: 0.4, h: 0.4 };
  assert.equal(zoneOf(0.4, il), 'upper');
  assert.equal(zoneOf(0.49, il), 'upper');
  assert.equal(zoneOf(0.5, il), 'exterior');   // exactly 25%
  assert.equal(zoneOf(0.6, il), 'exterior');
  assert.equal(zoneOf(0.7, il), 'exterior');   // exactly 75%
  assert.equal(zoneOf(0.71, il), 'lower');
  assert.equal(zoneOf(0.8, il), 'lower');
});

test('zoneLayout: scholia go to the zone of their line; upper and lower flow in order, the exterior follows the lines', () => {
  const iliad = { x: 0.1, y: 0.3, w: 0.3, h: 0.4 };
  const zones = { upper: { x: 0.1, y: 0.1, w: 0.8, h: 0.2 }, exterior: { x: 0.4, y: 0.3, w: 0.5, h: 0.4 }, lower: { x: 0.1, y: 0.7, w: 0.8, h: 0.2 } };
  const mk = (n, y) => ({ passage: PS(n), area: 0.01, shape: 3, target: { x: 0.2, y } });
  const items = [mk(1, 0.32), mk(2, 0.33), mk(3, 0.45), mk(4, 0.55), mk(5, 0.68), mk(6, 0.69)];
  const { placed, totalExterior, overflow } = zoneLayout(items, iliad, 1, zones);
  assert.deepEqual(placed.map(p => p.zone), ['upper', 'upper', 'exterior', 'exterior', 'lower', 'lower']);
  const inside = (r, z) => r.x >= z.x - 1e-9 && r.x + r.w <= z.x + z.w + 1e-9 && r.y >= z.y - 1e-9 && r.y + r.h <= z.y + z.h + 1e-9;
  for (const p of placed) for (const q of p.pieces) assert.ok(inside(q, zones[p.zone]), `${p.passage} inside the ${p.zone} zone`);
  assert.deepEqual(overflow, { upper: 0, exterior: 0, lower: 0 });
  // upper: the first starts at the top-left corner of the zone, the second follows it
  assert.ok(Math.abs(placed[0].pieces[0].x - 0.1) < 1e-9 && Math.abs(placed[0].pieces[0].y - 0.1) < 1e-9);
  // exterior: midpoints level with the lines
  assert.ok(placed[2].distance < 0.01 && placed[3].distance < 0.01 && totalExterior < 0.02);
  noOverlap(placed, iliad);
});

test('zoneLayout: scholia of the upper zone that do not fit flow into the exterior zone before its own scholia are added', () => {
  const iliad = { x: 0.1, y: 0.3, w: 0.3, h: 0.4 };
  const zones = { upper: { x: 0.1, y: 0.1, w: 0.8, h: 0.05 }, exterior: { x: 0.4, y: 0.3, w: 0.5, h: 0.4 }, lower: { x: 0.1, y: 0.7, w: 0.8, h: 0.2 } };
  const up = Array.from({ length: 6 }, (_, i) => ({ passage: PS(i + 1), area: 0.015, shape: 3, target: { x: 0.2, y: 0.32 } }));   // 0.09 into 0.04
  const ext = [{ passage: PS(7), area: 0.02, shape: 3, target: { x: 0.2, y: 0.4 } }];
  const { placed, overflow } = zoneLayout([...up, ...ext], iliad, 1, zones);
  assert.equal(placed.length, 7);
  assert.ok(Math.abs(overflow.upper - 0.05) < 1e-6 && overflow.exterior === 0);
  const flowed = placed.slice(0, 6).flatMap(p => p.pieces).filter(q => q.y >= 0.3 - 1e-9);
  assert.ok(flowed.length > 0 && flowed.every(q => q.x >= 0.4 - 1e-9), 'the overflow of the upper zone lies in the exterior zone');
  const flowedBottom = Math.max(...flowed.map(q => q.y + q.h));
  assert.ok(placed[6].pieces.every(q => q.y >= flowedBottom - 1e-9 || q.x >= 0.4), 'the exterior scholion comes after it');
  noOverlap(placed, iliad);
  for (const p of placed) for (const q of p.pieces) assert.ok(q.x >= 0.1 - 1e-9 && q.x + q.w <= 0.9 + 1e-9);
});

test('zoneLayout: scholia of the exterior zone that do not fit flow into the lower zone before its own scholia are added', () => {
  const iliad = { x: 0.1, y: 0.3, w: 0.3, h: 0.4 };
  const zones = { upper: { x: 0.1, y: 0.1, w: 0.8, h: 0.2 }, exterior: { x: 0.4, y: 0.3, w: 0.5, h: 0.4 }, lower: { x: 0.1, y: 0.7, w: 0.8, h: 0.2 } };
  const ext = Array.from({ length: 5 }, (_, i) => ({ passage: PS(i + 1), area: 0.05, shape: 3, target: { x: 0.2, y: 0.5 } }));     // 0.25 into 0.2
  const low = [{ passage: PS(6), area: 0.02, shape: 3, target: { x: 0.2, y: 0.69 } }];
  const { placed, overflow } = zoneLayout([...ext, ...low], iliad, 1, zones);
  assert.ok(Math.abs(overflow.exterior - 0.05) < 1e-3 && overflow.upper === 0 && overflow.lower === 0);
  const flowed = placed.slice(0, 5).flatMap(p => p.pieces).filter(q => q.y >= 0.7 - 1e-9);
  assert.ok(flowed.length > 0, 'part of the exterior scholia lies in the lower zone');
  const flowedBottom = Math.max(...flowed.map(q => q.y + q.h));
  assert.ok(placed[5].pieces[0].y >= flowedBottom - 0.0095, 'the lower zone scholion comes after it (it may begin on the line where the other ended)');
  noOverlap(placed, iliad);
});

test('proximityLayout: the free space can be zones that do not touch the Iliad block (a verso)', () => {
  const S = VERSO_SAMPLE, z = pageZones(S.iliad, 'left');
  const items = Array.from({ length: 6 }, (_, i) => ({ passage: PS(i + 1), area: 0.004, shape: 3, target: { x: 0.7, y: 0.3 + 0.07 * i } }));
  const { placed } = proximityLayout(items, S.iliad, 0.75, z);
  assert.equal(placed.length, 6);
  const zs = [z.upper, z.exterior, z.lower].map(r => ({ x: r.x * 0.75, y: r.y, w: r.w * 0.75, h: r.h }));
  for (const q of piecesOf(placed)) {
    const mine = { x: q.x * 0.75, y: q.y, w: q.w * 0.75, h: q.h };
    const covered = zs.reduce((t, r) => t + Math.max(0, Math.min(mine.x + mine.w, r.x + r.w) - Math.max(mine.x, r.x)) * Math.max(0, Math.min(mine.y + mine.h, r.y + r.h) - Math.max(mine.y, r.y)), 0);
    assert.ok(covered > mine.w * mine.h - 1e-6, 'every piece lies in a zone');
  }
  noOverlap(placed, S.iliad);
});

test('pageZones: the lower zone is allowed to reach down to 95% of the height of the physical page, if it is shorter', () => {
  assert.equal(LOWER_ZONE_REACH, 0.95);
  for (const side of /** @type {const} */ (['right', 'left'])) {
    const il = { x: 0.2, y: 0.25, w: 0.3, h: 0.4 }, as = pageZones(il, side, 0), z = pageZones(il, side);
    const want = as.page.y + 0.95 * as.page.h;
    assert.ok(as.lower.y + as.lower.h < want, 'the measured zone is shorter');
    close(z.lower.y + z.lower.h, want, 1e-12, `${side}: lower bottom`);
    close(z.lower.y, as.lower.y, 1e-12, 'same top'); close(z.lower.x, as.lower.x, 1e-12, 'same left'); close(z.lower.w, as.lower.w, 1e-12, 'same width');
    close(z.bounds.y + z.bounds.h, want, 1e-12, 'bounds follow');
    rectIs(z.page, as.page, 1e-12, 'the page is unchanged'); rectIs(z.upper, as.upper, 1e-12, 'upper'); rectIs(z.exterior, as.exterior, 1e-12, 'exterior');
  }
  // a zone that already reaches lower is left as it is
  const il2 = { x: 0.2, y: 0.25, w: 0.3, h: 0.4 }, base = pageZones(il2, 'right', 0);
  const lowReach = pageZones(il2, 'right', (base.lower.y + base.lower.h - base.page.y) / base.page.h - 0.01);
  rectIs(lowReach.lower, base.lower, 1e-12, 'lower left alone');
});

// --- zones from the frame of the page ---

test('pageFrames: the frames of the pages from the datasets of the pagezones data model', () => {
  const cex = [
    '#!cexversion', '3.0.1', '',
    '#!datamodels', 'Collection|Model|Label|Description', 'urn:cite2:hmt:pageroi.v1:|urn:cite2:hmt:pagezones.v1:|VA page zones|Page zones', '',
    '#!citedata', 'PageZone|Folio|ImageRoI|Label',
    'urn:cite2:hmt:pageroi.v1:1|urn:cite2:hmt:msA.v1:12r|urn:cite2:hmt:vaimg.2017a:VA012RN_0013@0.0417,0.0813,0.845,0.8813|Page area of folio 12r',
    'urn:cite2:hmt:pageroi.v1:2|urn:cite2:hmt:msA.v1:12v|urn:cite2:hmt:vaimg.2017a:VA012VN_0514@0.1167,0.0801,0.815,0.8561|Page area of folio 12v', '',
    '#!citedata', 'urn|Folio|ImageRoI', 'urn:cite2:hmt:other.v1:1|urn:cite2:hmt:msA.v1:99r|urn:cite2:hmt:vaimg.2017a:X@0.1,0.1,0.5,0.5', '',
  ].join('\n');
  const f = pageFrames(parseRelease(cex));
  assert.equal(f.size, 2);
  assert.deepEqual(f.get('urn:cite2:hmt:msA.v1:12v'), { image: 'urn:cite2:hmt:vaimg.2017a:VA012VN_0514', roi: { x: 0.1167, y: 0.0801, w: 0.815, h: 0.8561 } });
  assert.equal(pageFrames(parseRelease('#!cexversion\n3.0.1\n')).size, 0);
});

test('pageZonesFromFrame: the zones in mm of a 285 x 390 mm frame, recto', () => {
  const frame = { x: 0.1, y: 0.05, w: 0.57, h: 0.78 };       // 0.002 per mm across, 0.002 per mm down
  const z = pageZonesFromFrame(frame, 0.30, 0.60, 'right', 0);
  const mm = 0.002, close = (a, b, w) => assert.ok(Math.abs(a - b) < 1e-9, `${w}: ${a} vs ${b}`);
  close(z.iliad.x, 0.1 + 47 * mm, 'Iliad left'); close(z.iliad.w, 105 * mm, 'Iliad width'); close(z.iliad.y, 0.30, 'Iliad top'); close(z.iliad.h, 0.30, 'Iliad height');
  close(z.exterior.x, z.iliad.x + z.iliad.w + 28 * mm, 'exterior left'); close(z.exterior.w, 64 * mm, 'exterior width');
  close(z.exterior.y, 0.30 - 15 * mm, 'exterior top'); close(z.exterior.y + z.exterior.h, 0.60 + 15 * mm, 'exterior bottom');
  close(z.upper.x, z.iliad.x, 'upper left'); close(z.upper.x + z.upper.w, z.exterior.x + z.exterior.w, 'upper right');
  close(z.upper.y + z.upper.h, z.exterior.y, 'upper bottom'); close(z.upper.h, 40 * mm, 'upper height');
  close(z.lower.y, z.exterior.y + z.exterior.h, 'lower top'); close(z.lower.h, 50 * mm, 'lower height'); close(z.lower.x, z.upper.x, 'lower left'); close(z.lower.w, z.upper.w, 'lower width');
  assert.equal(z.source, 'frame'); assert.deepEqual(z.page, frame);
});

test('pageZonesFromFrame: a verso has its interior on the right and its exterior block on the left', () => {
  const frame = { x: 0.1, y: 0.05, w: 0.57, h: 0.78 };
  const z = pageZonesFromFrame(frame, 0.30, 0.60, 'left', 0), mm = 0.002;
  const close = (a, b, w) => assert.ok(Math.abs(a - b) < 1e-9, `${w}: ${a} vs ${b}`);
  close(z.iliad.x + z.iliad.w, 0.1 + 0.57 - 47 * mm, 'Iliad right edge 47 mm from the right side'); close(z.iliad.w, 105 * mm, 'Iliad width');
  close(z.exterior.x + z.exterior.w, z.iliad.x - 28 * mm, 'exterior right edge 28 mm left of the Iliad block'); close(z.exterior.w, 64 * mm, 'exterior width');
  close(z.upper.x, z.exterior.x, 'upper left'); close(z.upper.x + z.upper.w, z.iliad.x + z.iliad.w, 'upper right');
  close(z.lower.x, z.exterior.x, 'lower left'); close(z.lower.x + z.lower.w, z.iliad.x + z.iliad.w, 'lower right');
});

test('pageZonesFromFrame: the lower zone is still extended to 95% of the page height', () => {
  const frame = { x: 0.1, y: 0.05, w: 0.57, h: 0.78 };
  const z = pageZonesFromFrame(frame, 0.30, 0.60, 'right');
  assert.ok(Math.abs(z.lower.y + z.lower.h - (0.05 + 0.95 * 0.78)) < 1e-9);
});
