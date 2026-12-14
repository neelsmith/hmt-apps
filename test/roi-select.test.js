import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCommentaryLinks, iliadReference, regionPixels, fullResolutionRegion } from '../src/roi-select.js';

const VA = 'urn:cts:greekLit:tlg0012.tlg001.msA:';
const VB = 'urn:cts:greekLit:tlg0012.tlg001.msB:';
const SCH = 'urn:cts:greekLit:tlg5026.msA.hmt:';
const refs = ['1.1', '1.2', '1.3', '1.4'];
const textOf = v => ({ refs, pos: new Map(refs.map((r, i) => [r, i])), v });
const versions = [
  { urn: VA, texts: [{ urn: VA.slice(0, -1) + '.normalized:' }] },
  { urn: VB, texts: [{ urn: VB.slice(0, -1) + '.normalized:' }] },
];
const textIndex = new Map(versions.map(v => [v.texts[0].urn, textOf(v.urn)]));

test('iliadReference', () => {
  assert.equal(iliadReference(`${VA}1.5`), '1.5');
  assert.equal(iliadReference('urn:cts:greekLit:tlg0012.tlg001.msA.normalized:1.5@word'), '1.5');
  assert.equal(iliadReference(`${SCH}1.5`), null);
  assert.equal(iliadReference('not a urn'), null);
});

test('an Iliad passage goes with the scholia indexed to it, in any version, ranges included', () => {
  const pairs = [
    { scholion: `${SCH}1.1.comment`, target: `${VA}1.2` },
    { scholion: `${SCH}1.2`, target: `${VB}1.2-1.3` },
    { scholion: `${SCH}1.3`, target: `${VA}1.4` },
    { scholion: `${SCH}1.4`, target: `${VA}UNKNOWN` },
  ];
  const links = buildCommentaryLinks(pairs, versions, textIndex);
  const rel = links.relatedTo(`${VA}1.2`);
  assert.equal(rel.what, 'scholia');
  assert.ok(rel.test(`${SCH}1.1`));          // lemma/comment parts are ignored
  assert.ok(rel.test(`${SCH}1.2`));          // the range 1.2-1.3 in another version covers 1.2
  assert.ok(!rel.test(`${SCH}1.3`));
  assert.ok(!rel.test(`${VA}1.2`));          // an Iliad passage is not a scholion
  const none = links.relatedTo(`${VA}1.1`);
  assert.ok(!none.test(`${SCH}1.1`));
});

test('a scholion goes with the Iliad passages it comments on', () => {
  const pairs = [{ scholion: `${SCH}1.2`, target: `${VB}1.2-1.3` }, { scholion: `${SCH}1.3`, target: `${VA}1.4` }];
  const rel = buildCommentaryLinks(pairs, versions, textIndex).relatedTo(`${SCH}1.2.lemma`);
  assert.equal(rel.what, 'iliad');
  assert.ok(rel.test(`${VA}1.2`) && rel.test(`${VA}1.3`));
  assert.ok(!rel.test(`${VA}1.4`));
  assert.ok(!rel.test(`${SCH}1.2`));
});

test('a single reference that cannot be resolved in its text still counts; other passages go with nothing', () => {
  const pairs = [{ scholion: `${SCH}2.1`, target: `${VA}2.7` }, { scholion: `${SCH}2.2`, target: `${VA}2.UNKNOWN` }];
  const links = buildCommentaryLinks(pairs, versions, textIndex);
  assert.ok(links.relatedTo(`${SCH}2.1`).test(`${VA}2.7`));
  assert.ok(!links.relatedTo(`${SCH}2.2`).test(`${VA}2.7`));
  assert.equal(links.relatedTo('urn:cts:greekLit:tlg0011.tlg001.x:1.1'), null);
});

test('regionPixels gives whole pixels inside the image', () => {
  assert.deepEqual(regionPixels({ x: 10.4, y: 20.6, w: 100.2, h: 50.5 }), { x: 10, y: 21, w: 100, h: 51 });
  assert.deepEqual(regionPixels({ x: -5, y: 0, w: 5000, h: 0.2 }, 1000, 800), { x: 0, y: 0, w: 1000, h: 1 });
  assert.deepEqual(regionPixels({ x: 990, y: 790, w: 100, h: 100 }, 1000, 800), { x: 990, y: 790, w: 10, h: 10 });
});

test('fullResolutionRegion asks for the region at size full', () => {
  const r = fullResolutionRegion((region, size) => `S/${region}/${size}/0/default.jpg`, { x: 10.4, y: 20, w: 300, h: 40 }, 4000, 5000);
  assert.deepEqual(r, { url: 'S/10,20,300,40/full/0/default.jpg', w: 300, h: 40 });
});

// ---- RegionSelect (DOM glue, with a minimal stand-in for the DOM) -----------------

import { RegionSelect } from '../src/roi-select.js';

function fakeRect(passage, x = 0, y = 0, w = 10, h = 10) {
  const classes = new Set(['roi']);
  return {
    dataset: { passage },
    classList: { add: (...c) => c.forEach(k => classes.add(k)), remove: (...c) => c.forEach(k => classes.delete(k)), contains: k => classes.has(k) },
    getAttribute: a => ({ x, y, width: w, height: h })[a],
    has: k => classes.has(k),
  };
}

function setup(rects, image) {
  const overlay = { querySelectorAll: sel => rects.filter(r => sel.split(',').map(s => s.trim().slice(1)).some(k => r.has(k)) || sel === '.roi') };
  const listeners = {};
  const viewer = { overlay, image, root: { addEventListener: (t, f, capture) => { listeners[t] = { f, capture }; } } };
  const toasts = [];
  const links = buildCommentaryLinks(
    [{ scholion: `${SCH}1.2`, target: `${VA}1.2` }, { scholion: `${SCH}1.3`, target: `${VA}1.2` }],
    versions, textIndex);
  const rs = new RegionSelect(viewer, { getLinks: () => links, label: p => `L(${p})`, toast: m => toasts.push(m) });
  return { rs, listeners, toasts, rects };
}

test('selecting an Iliad region marks it and its scholia, and clearing removes the marks', () => {
  const il = fakeRect(`${VA}1.2`), s1 = fakeRect(`${SCH}1.2`), s2 = fakeRect(`${SCH}1.3`), other = fakeRect(`${SCH}1.9`);
  const { rs } = setup([il, s1, s2, other]);
  const note = rs.select(il);
  assert.ok(il.has('selected') && s1.has('related') && s2.has('related'));
  assert.ok(!other.has('related') && !il.has('related'));
  assert.match(note, /2 scholia marked/);
  rs.select(s1);                                   // a new selection replaces the old one
  assert.ok(!il.has('selected') && s1.has('selected') && il.has('related') && !s2.has('related'));
  rs.clear();
  assert.ok(![il, s1, s2, other].some(r => r.has('selected') || r.has('related')));
});

test('a region with nothing indexed to it on the image says so', () => {
  const il = fakeRect(`${VA}1.1`), s = fakeRect(`${SCH}1.2`);
  assert.match(setup([il, s]).rs.select(il), /no scholia indexed to it on this image/);
});

test('openFull opens the region at full resolution in a new tab', () => {
  const el = fakeRect(`${VA}1.2`, 100.4, 200, 300, 40);
  const image = { width: 4000, height: 5000, urlFor: (region, size) => `S/${region}/${size}/0/default.jpg` };
  const { rs, toasts } = setup([el], image);
  const opened = [];
  globalThis.window = { open: (...a) => opened.push(a) };
  rs.openFull(el);
  assert.deepEqual(opened, [['S/100,200,300,40/full/0/default.jpg', '_blank', 'noopener,noreferrer']]);
  assert.match(toasts[0], /300 × 40 pixels/);
  delete globalThis.window;
});

test('double click on a region is taken over; Shift-double-click and a click elsewhere are left to the viewer zoom', () => {
  const el = fakeRect(`${VA}1.2`, 0, 0, 10, 10);
  const image = { width: 100, height: 100, urlFor: (r, s) => `S/${r}/${s}` };
  const { listeners } = setup([el], image);
  assert.equal(listeners.dblclick.capture, true);
  globalThis.window = { open: () => {} };
  globalThis.Element = class {};
  let stopped = 0;
  const ev = over => ({ shiftKey: false, target: {}, clientX: 1, clientY: 1, stopImmediatePropagation: () => stopped++, preventDefault() {}, ...over });
  globalThis.document = { elementsFromPoint: () => [el] };
  listeners.dblclick.f(ev({}));
  assert.equal(stopped, 1);
  listeners.dblclick.f(ev({ shiftKey: true }));
  assert.equal(stopped, 1);
  globalThis.document = { elementsFromPoint: () => [] };
  listeners.dblclick.f(ev({}));
  assert.equal(stopped, 1);
  delete globalThis.window; delete globalThis.document; delete globalThis.Element;
});
