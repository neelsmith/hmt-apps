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

test('proximityLayout: a scholion goes beside the Iliad area, level with its line, with its area and shape', () => {
  const area = { x: 0.3, y: 0.2, w: 0.3, h: 0.5 };
  // the line is at the right edge of the area, half way down; the scholion is 0.1 x 0.1 (as pixels, with aspect 1)
  const it = { passage: 's1', area: 0.01, shape: 1, target: { x: 0.6, y: 0.45 } };
  const { placed, unplaced } = proximityLayout([it], area, 1, FULL);
  assert.equal(unplaced.length, 0);
  const r = placed[0].roi;
  assert.ok(Math.abs(r.w * r.h - 0.01) < 1e-9 && Math.abs(r.w - r.h) < 1e-9, 'area and shape kept');
  assert.ok(r.x >= 0.6 - 0.005, 'outside the Iliad area, on its right');
  assert.ok(Math.abs(r.x - 0.6) < 0.01, 'next to it');
  assert.ok(Math.abs(r.y + r.h / 2 - 0.45) < 0.005, 'level with the line');
});

test('proximityLayout: nothing overlaps the Iliad area or another scholion, all stay in the image', () => {
  const area = { x: 0.3, y: 0.2, w: 0.3, h: 0.5 };
  const items = [0.2, 0.25, 0.3, 0.35, 0.4, 0.45].map((y, i) => ({ passage: 's' + i, area: 0.012, shape: 2, target: { x: 0.55, y } }));
  const { placed, unplaced } = proximityLayout(items, area, 0.75, FULL);
  assert.equal(placed.length + unplaced.length, 6);
  assert.equal(unplaced.length, 0);
  placed.forEach((p, i) => {
    assert.ok(!overlap({ ...p.roi, x: p.roi.x * 0.75, w: p.roi.w * 0.75 }, { ...area, x: area.x * 0.75, w: area.w * 0.75 }));
    assert.ok(p.roi.x >= -1e-9 && p.roi.y >= -1e-9 && p.roi.x + p.roi.w <= 1 + 1e-9 && p.roi.y + p.roi.h <= 1 + 1e-9);
    placed.slice(i + 1).forEach(q => assert.ok(!overlap(p.roi, q.roi), 'no overlap'));
    assert.ok(Math.abs(p.roi.w * p.roi.h - 0.012) < 1e-9);
  });
});

test('proximityLayout: a scholion too large for the page, or with no free place, is not placed', () => {
  const area = { x: 0, y: 0, w: 1, h: 1 };
  assert.deepEqual(proximityLayout([{ passage: 'a', area: 0.01, shape: 1, target: { x: 0.5, y: 0.5 } }], area, 1, FULL).unplaced.map(u => u.reason), ['no free place in the target area in document order']);
  assert.equal(proximityLayout([{ passage: 'b', area: 2, shape: 1, target: { x: 0.5, y: 0.5 } }], { x: 0.4, y: 0.4, w: 0.1, h: 0.1 }, 1, FULL).unplaced[0].reason, 'too large for the target area');
});

test('proximityItems: area of the trimmed pieces, shape of the indexed rectangle, target the middle of the line', () => {
  const S = 'urn:cts:greekLit:tlg5026.msA.hmt:1.28', L1 = 'urn:cts:greekLit:tlg0012.tlg001.msA:1.5', L2 = 'urn:cts:greekLit:tlg0012.tlg001.msA:1.6';
  const iliad = [{ passage: L1, roi: { x: 0.4, y: 0.4, w: 0.2, h: 0.02 } }, { passage: L2, roi: { x: 0.4, y: 0.44, w: 0.2, h: 0.02 } }];
  const indexed = [{ passage: S, roi: { x: 0.1, y: 0.1, w: 0.5, h: 0.4 } }];
  const trimmed = [{ passage: S, roi: { x: 0.1, y: 0.1, w: 0.5, h: 0.3 } }, { passage: S, roi: { x: 0.1, y: 0.4, w: 0.3, h: 0.1 } }];
  const ref = p => /:(\d+\.\d+)$/.exec(p)?.[1] ?? null;
  const { items, unplaced } = proximityItems(indexed, trimmed, iliad, ref, () => ['1.5', '1.6', '9.9'], 0.75);
  assert.equal(items.length, 1);
  assert.ok(Math.abs(items[0].area - (0.5 * 0.3 + 0.3 * 0.1)) < 1e-9);
  assert.ok(Math.abs(items[0].shape - (0.5 * 0.75) / 0.4) < 1e-9);
  assert.ok(Math.abs(items[0].target.x - 0.5) < 1e-9 && Math.abs(items[0].target.y - 0.43) < 1e-9);
  const off = proximityItems(indexed, trimmed, iliad, ref, () => ['9.9'], 0.75);
  assert.deepEqual(off.unplaced.map(u => u.passage), [S]);
  assert.equal(off.items.length, 0);
});

test('proximityLayout: scholia stay within the bounds and never overlap each other or the Iliad area', () => {
  const area = { x: 0.3, y: 0.3, w: 0.2, h: 0.4 };
  const bounds = { x: 0.2, y: 0.25, w: 0.5, h: 0.5 };     // a frame round the area, 0.1 wide on the left, 0.2 on the right
  const items = [0.3, 0.4, 0.5, 0.6].map((y, i) => ({ passage: 's' + i, area: 0.02, shape: 1, target: { x: 0.5, y } }));
  const { placed, unplaced } = proximityLayout(items, area, 1, bounds);
  assert.equal(placed.length + unplaced.length, 4);
  for (const p of placed) {
    const r = p.roi;
    assert.ok(r.x >= bounds.x - 1e-9 && r.y >= bounds.y - 1e-9 && r.x + r.w <= bounds.x + bounds.w + 1e-9 && r.y + r.h <= bounds.y + bounds.h + 1e-9, 'inside the bounds');
    assert.ok(!overlap(r, area), 'outside the Iliad area');
  }
  assert.ok(placed.every((p, i) => placed.slice(i + 1).every(q => !overlap(p.roi, q.roi))), 'no two scholia overlap');
  assert.equal(proximityLayout([{ passage: 'big', area: 0.5, shape: 1, target: { x: 0.5, y: 0.5 } }], area, 1, bounds).unplaced[0].reason, 'too large for the target area');
});

test('proximityLayout: when they cannot all fit without overlap, the rest are left unplaced', () => {
  const area = { x: 0.4, y: 0.4, w: 0.2, h: 0.2 };
  const bounds = { x: 0.3, y: 0.3, w: 0.4, h: 0.4 };      // a frame 0.1 wide: room for a few 0.1 x 0.1 blocks only
  const items = Array.from({ length: 20 }, (_, i) => ({ passage: 's' + i, area: 0.01, shape: 1, target: { x: 0.5, y: 0.5 } }));
  const { placed, unplaced } = proximityLayout(items, area, 1, bounds);
  assert.equal(placed.length + unplaced.length, 20);
  assert.ok(unplaced.length > 0 && placed.length > 0);
  assert.ok(placed.every((p, i) => placed.slice(i + 1).every(q => !overlap(p.roi, q.roi))) && placed.every(p => !overlap(p.roi, area)));
});

test('proximityLayout: re-placement beats a plain greedy order (a large block does not crowd out the small ones)', () => {
  const area = { x: 0.45, y: 0.45, w: 0.1, h: 0.1 };
  const bounds = { x: 0.2, y: 0.2, w: 0.6, h: 0.6 };
  const items = [
    { passage: 'a', area: 0.04, shape: 1, target: { x: 0.5, y: 0.3 } },
    { passage: 'b', area: 0.01, shape: 1, target: { x: 0.5, y: 0.3 } },
    { passage: 'c', area: 0.01, shape: 1, target: { x: 0.5, y: 0.3 } },
  ];
  const { placed, unplaced } = proximityLayout(items, area, 1, bounds);
  assert.equal(unplaced.length, 0);
  assert.ok(placed.every((p, i) => placed.slice(i + 1).every(q => !overlap(p.roi, q.roi))));
});

test('proximityLayout: a block too flat for the free space is reflowed taller, keeping its area', () => {
  const area = { x: 0.1, y: 0.1, w: 0.5, h: 0.8 };
  const bounds = { x: 0.1, y: 0.1, w: 0.7, h: 0.8 };      // only a 0.2-wide column to the right of the Iliad area
  const items = [{ passage: 'f', area: 0.01, shape: 20, target: { x: 0.65, y: 0.5 } }];   // indexed 20:1, so about 0.45 wide
  const { placed, unplaced } = proximityLayout(items, area, 1, bounds);
  assert.equal(unplaced.length, 0);
  const r = placed[0].roi;
  assert.ok(Math.abs(r.w * r.h - 0.01) < 1e-9, 'same area');
  assert.ok(r.w / r.h < 20 && placed[0].reshaped);
  assert.ok(r.x >= 0.6 - 1e-9 && r.x + r.w <= 0.8 + 1e-9, 'in the column');
  assert.ok(!proximityLayout([{ passage: 'f', area: 0.01, shape: 1, target: { x: 0.65, y: 0.5 } }], area, 1, bounds).placed[0].reshaped, 'a block that fits keeps its shape');
});

import { compareDocumentOrder } from '../src/mep.js';

test('compareDocumentOrder: references compared number by number', () => {
  const U = r => 'urn:cts:greekLit:tlg5026.msA.hmt:' + r;
  assert.ok(compareDocumentOrder(U('1.9'), U('1.28')) < 0);
  assert.ok(compareDocumentOrder(U('2.1'), U('1.28')) > 0);
  assert.ok(compareDocumentOrder(U('1.28'), U('1.28')) === 0);
  assert.deepEqual(['1.28', '1.3', '10.1', '1.100'].map(U).sort(compareDocumentOrder).map(u => u.split(':').pop()), ['1.3', '1.28', '1.100', '10.1']);
});

test('proximityLayout: scholia are in document order (below, or in the same rows and to the right)', () => {
  const U = r => 'urn:cts:greekLit:tlg5026.msA.hmt:' + r;
  const area = { x: 0.3, y: 0.3, w: 0.2, h: 0.4 };
  const bounds = { x: 0.1, y: 0.1, w: 0.7, h: 0.8 };
  // targets in the reverse of the document order: the first scholion wants to be lowest
  const items = ['1.1', '1.2', '1.3', '1.4'].map((r, i) => ({ passage: U(r), area: 0.01, shape: 1, target: { x: 0.4, y: 0.65 - 0.1 * i } }));
  const { placed, unplaced } = proximityLayout(items, area, 1, bounds);
  assert.equal(unplaced.length, 0);
  const rs = items.map(it => placed.find(p => p.passage === it.passage).roi);
  const before = (a, b) => a.y + a.h <= b.y + 1e-6 || (!(b.y + b.h <= a.y + 1e-6) && a.x + a.w <= b.x + 1e-6);
  for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) assert.ok(before(rs[i], rs[j]), `${i} before ${j}`);
});

import { pageZones, exteriorSide, ZONE_RATIOS } from '../src/mep.js';

const close = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b}`);
const rectIs = (got, want, tol, what) => ['x', 'y', 'w', 'h'].forEach(k => close(got[k], want[k], tol, `${what}.${k}`));

test('exteriorSide: right on a recto, left on a verso', () => {
  assert.equal(exteriorSide('urn:cite2:hmt:msA.v1:85r'), 'right');
  assert.equal(exteriorSide('urn:cite2:hmt:msA.v1:85v'), 'left');
  assert.equal(exteriorSide('urn:cite2:hmt:msA.v1:front'), null);
});

test('pageZones: the sample page (VA085RN_0086) comes out as marked', () => {
  const z = pageZones({ x: 0.1516, y: 0.2361, w: 0.4452, h: 0.4918 }, 'right');
  rectIs(z.page, { x: 0.0449, y: 0.0708, w: 0.8380, h: 0.8658 }, 0.0015, 'page');
  rectIs(z.exterior, { x: 0.5975, y: 0.2320, w: 0.2048, h: 0.4948 }, 0.005, 'exterior');
  rectIs(z.upper, { x: 0.1599, y: 0.1256, w: 0.6407, h: 0.1067 }, 0.015, 'upper');
  rectIs(z.lower, { x: 0.1425, y: 0.7271, w: 0.6635, h: 0.1062 }, 0.015, 'lower');
});

test('pageZones: the blocks fit round the Iliad block; a verso is the mirror image', () => {
  const il = { x: 0.2, y: 0.3, w: 0.4, h: 0.4 };
  const r = pageZones(il, 'right'), l = pageZones(il, 'left');
  close(r.exterior.x, il.x + il.w, 1e-12, 'exterior starts where the Iliad block ends');
  close(r.upper.y + r.upper.h, il.y, 1e-12, 'upper ends where it starts');
  close(r.lower.y, il.y + il.h, 1e-12, 'lower starts where it ends');
  close(r.upper.x + r.upper.w, r.exterior.x + r.exterior.w, 1e-12, 'upper reaches the outer edge');
  assert.equal(r.target.length, 8);
  assert.ok(r.page.x < r.bounds.x && r.page.y < r.bounds.y && r.page.x + r.page.w > r.bounds.x + r.bounds.w && r.page.y + r.page.h > r.bounds.y + r.bounds.h);
  close(l.exterior.x + l.exterior.w, il.x, 1e-12, 'exterior ends where the Iliad block starts');
  close(l.exterior.w, r.exterior.w, 1e-12, 'same width');
  close(l.upper.x + l.upper.w, il.x + il.w, 1e-12, 'upper reaches the inner edge of the Iliad block');
  close((il.x - l.page.x) / il.w, ZONE_RATIOS.pageOuter + ZONE_RATIOS.exteriorWidth, 1e-9, 'outer margin on the left');
  close((l.page.x + l.page.w - (il.x + il.w)) / il.w, ZONE_RATIOS.pageInner, 1e-9, 'inner margin on the right');
  close(l.bounds.w, r.bounds.w, 1e-12, 'bounds mirror');
});
