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

import { parseRelease } from '../src/hmt-release.js';
import { pageZones, imageId } from '../src/mep.js';

const ZONES = [
  '#!cexversion', '3.0.0', '',
  '#!datamodels', 'Collection|Model|Label|Description',
  'urn:cite2:hmt:pageblocks-va.v1:|urn:cite2:hmt:pagezones.v1:|VA page zones|x',
  'urn:cite2:hmt:other.v1:|urn:cite2:hmt:othermodel.v1:|other|x', '',
  '#!citedata',
  'IliadZone|Folio|ImageRoI|Notes',                // the first column is not named urn, as in va-text-blocks.cex
  'urn:cite2:hmt:pageblocks-va.v1:1|urn:cite2:hmt:msA.v1:12r|urn:cite2:hmt:vaimg.v1:VA012RN_0013@0.0551,0.2305,0.5115,0.494|',
  'urn:cite2:hmt:pageblocks-va.v1:2|urn:cite2:hmt:msA.v1:79v|urn:cite2:hmt:vaimg.v1:VA079VN_0580@0.1,0.2,0.3,0.4|',
  'urn:cite2:hmt:pageblocks-va.v1:3|urn:cite2:hmt:msA.v1:79v|urn:cite2:hmt:vaimg.v1:VA079VN_0580@0.5,0.2,0.3,0.4|two zones',
  'urn:cite2:hmt:pageblocks-va.v1:4||urn:cite2:hmt:vaimg.v1:VA1@0.1,0.1,0.1,0.1|no page',
  'urn:cite2:hmt:pageblocks-va.v1:5|urn:cite2:hmt:msA.v1:80r|nonsense|no roi', '',
  '#!citedata',
  'urn|Folio|ImageRoI',
  'urn:cite2:hmt:other.v1:1|urn:cite2:hmt:msA.v1:12r|urn:cite2:hmt:vaimg.v1:VA012RN_0013@0.1,0.1,0.1,0.1', ''].join('\n');

test('pageZones: the rows of collections that follow the page zones model, by page', () => {
  const z = pageZones(parseRelease(ZONES));
  assert.deepEqual([...z.keys()], ['urn:cite2:hmt:msA.v1:12r', 'urn:cite2:hmt:msA.v1:79v']);
  const a = z.get('urn:cite2:hmt:msA.v1:12r');
  assert.equal(a.length, 1);
  assert.equal(a[0].image, 'urn:cite2:hmt:vaimg.v1:VA012RN_0013');
  assert.deepEqual(a[0].roi, { x: 0.0551, y: 0.2305, w: 0.5115, h: 0.494 });
  assert.equal(z.get('urn:cite2:hmt:msA.v1:79v').length, 2);
  assert.equal(pageZones(parseRelease('#!cexversion\n3.0.0\n')).size, 0);
});

test('imageId: an image without its collection', () => {
  assert.equal(imageId('urn:cite2:hmt:vaimg.v1:VA012RN_0013'), 'VA012RN_0013');
  assert.equal(imageId('urn:cite2:hmt:vaimg.2017a:VA012RN_0013'), imageId('urn:cite2:hmt:vaimg.v1:VA012RN_0013'));
});
