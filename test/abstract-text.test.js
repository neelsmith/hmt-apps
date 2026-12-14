import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { parseRelease } from '../src/hmt-release.js';
import { buildTextIndex } from '../src/text-index.js';
import { codices } from '../src/codices.js';
import { indexPages } from '../src/propernames.js';
import { commentaryPairs, commentarySpans } from '../src/iliad-scholia.js';
import {
  codexTexts, textUnits, unitText, resolveUnits, rangeRef, shiftRange, exampleRefs, scholiaOnRange,
  commentaryTargets, resolveTarget, isIliadVersion,
} from '../src/abstract-text.js';

const CEX = `#!ctscatalog
urn|citationScheme|groupName|workTitle|versionLabel|exemplarLabel|online|language
urn:cts:greekLit:tlg0012.tlg001.msA:|book,line|Homeric poetry|Iliad|Venetus A||true|grc
urn:cts:greekLit:tlg0012.tlg001.msB:|book,line|Homeric poetry|Iliad|Venetus B||true|grc
urn:cts:greekLit:tlg7000.tlg001.msA:|book, poem, line|Anthology|Selected poems|Poems||true|grc
urn:cts:greekLit:tlg5026.msA.hmt:|book,scholion,part|Scholia|Main scholia|HMT||true|grc
urn:cts:greekLit:tlg0012.tlg001.e4:|book,line|Homeric poetry|Iliad|Escorial 4||false|grc
#!datamodels
Collection|Model|Label|Description
urn:cite2:hmt:msA.v1:|urn:cite2:hmt:datamodels.v1:codexmodel|A|A
urn:cite2:hmt:msB.v1:|urn:cite2:hmt:datamodels.v1:codexmodel|B|B
urn:cite2:hmt:empty.v1:|urn:cite2:hmt:datamodels.v1:codexmodel|E|E
urn:cite2:hmt:commentary.v1:all|urn:cite2:cite:datamodels.v1:commentarymodel|Commentary|C
#!citecollections
URN|Description|Labelling property|Ordering property|License
urn:cite2:hmt:msA.v1:|Venetus A|urn:cite2:hmt:msA.v1.label:|urn:cite2:hmt:msA.v1.sequence:|x
urn:cite2:hmt:msB.v1:|Venetus B|urn:cite2:hmt:msB.v1.label:|urn:cite2:hmt:msB.v1.sequence:|x
urn:cite2:hmt:empty.v1:|Empty codex|urn:cite2:hmt:empty.v1.label:|urn:cite2:hmt:empty.v1.sequence:|x
#!ctsdata
urn:cts:greekLit:tlg0012.tlg001.msA.normalized:1.title|Title
urn:cts:greekLit:tlg0012.tlg001.msA.normalized:1.1|n1
urn:cts:greekLit:tlg0012.tlg001.msA.normalized:1.2|n2
urn:cts:greekLit:tlg0012.tlg001.msA.normalized:1.3|n3
urn:cts:greekLit:tlg0012.tlg001.msA.normalized:2.1|m1
urn:cts:greekLit:tlg0012.tlg001.msA.normalized:2.2|m2
urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:1.1|d1
urn:cts:greekLit:tlg0012.tlg001.msB.diplomatic:1.1|b1
urn:cts:greekLit:tlg7000.tlg001.msA.diplomatic:9.387.title|T
urn:cts:greekLit:tlg7000.tlg001.msA.diplomatic:9.387.1|p1
urn:cts:greekLit:tlg7000.tlg001.msA.diplomatic:9.387.2|p2
urn:cts:greekLit:tlg7000.tlg001.msA.diplomatic:9.385.1|q1
urn:cts:greekLit:tlg5026.msA.hmt.normalized:1.1.lemma|lem1
urn:cts:greekLit:tlg5026.msA.hmt.normalized:1.1.comment|com1
urn:cts:greekLit:tlg5026.msA.hmt.normalized:1.2.lemma|
urn:cts:greekLit:tlg5026.msA.hmt.normalized:1.2.comment|com2
urn:cts:greekLit:tlg5026.msA.hmt.normalized:1.3.comment|com3
#!citerelationset
urn|urn:cite2:hmt:hmtdse.v1:all
label|DSE
passage|imageroi|surface
urn:cts:greekLit:tlg0012.tlg001.msA:1.1|urn:cite2:hmt:vaimg.2017a:V1@0,0,1,1|urn:cite2:hmt:msA.v1:1r
urn:cts:greekLit:tlg0012.tlg001.msA:2.1|urn:cite2:hmt:vaimg.2017a:V2@0,0,1,1|urn:cite2:hmt:msA.v1:2r
urn:cts:greekLit:tlg7000.tlg001.msA:9.387.1|urn:cite2:hmt:vaimg.2017a:V2@0,0,1,1|urn:cite2:hmt:msA.v1:2r
urn:cts:greekLit:tlg5026.msA.hmt:1.1|urn:cite2:hmt:vaimg.2017a:V1@0,0,1,1|urn:cite2:hmt:msA.v1:1r
urn:cts:greekLit:tlg0012.tlg001.msB:1.1|urn:cite2:hmt:vbimg.2017a:W1@0,0,1,1|urn:cite2:hmt:msB.v1:1r
urn:cts:greekLit:tlg0012.tlg001.e4:1.1|urn:cite2:hmt:vbimg.2017a:W1@0,0,1,1|urn:cite2:hmt:msB.v1:2r
#!citerelationset
urn|urn:cite2:hmt:commentary.v1:all
label|Commentary
scholion|iliad
urn:cts:greekLit:tlg5026.msA.hmt:1.1|urn:cts:greekLit:tlg0012.tlg001.msA:1.1-1.3
urn:cts:greekLit:tlg5026.msA.hmt:1.2|urn:cts:greekLit:tlg0012.tlg001.msA:1.2@word
urn:cts:greekLit:tlg5026.msA.hmt:1.3|urn:cts:greekLit:tlg0012.tlg001.msA:13.UNKNOWN
urn:cts:greekLit:tlg5026.msA.hmt:1.3|urn:cts:greekLit:tlg0012.tlg001.msB:1.1
`;
const release = parseRelease(CEX);
const idx = buildTextIndex(release);
const pages = indexPages(release);
const VA = 'urn:cts:greekLit:tlg0012.tlg001.msA:';
const SCH = 'urn:cts:greekLit:tlg5026.msA.hmt:';
const ANTH = 'urn:cts:greekLit:tlg7000.tlg001.msA:';

test('codexTexts: the online texts the DSE puts on pages of each codex, in catalog order; codices with none are left out', () => {
  const list = codexTexts(codices(release), pages.surfacesOf, idx, release.ctsCatalog());
  assert.deepEqual(list.map(x => x.codex.urn), ['urn:cite2:hmt:msA.v1:', 'urn:cite2:hmt:msB.v1:']);
  assert.deepEqual(list[0].texts.map(t => t.version), [VA, ANTH, SCH]);
  assert.deepEqual(list[0].texts.map(t => t.label), ['Iliad', 'Selected poems', 'Main scholia']);
  // Escorial 4 is placed on a page of msB in the DSE but has no online text: not offered
  assert.deepEqual(list[1].texts.map(t => t.version), ['urn:cts:greekLit:tlg0012.tlg001.msB:']);
});

test('textUnits: a scholion is one unit with lemma and comment; other texts one unit per reference', () => {
  const sch = textUnits(idx.get('urn:cts:greekLit:tlg5026.msA.hmt.normalized:'));
  assert.deepEqual(sch.refs, ['1.1', '1.2', '1.3']);
  const t = idx.get('urn:cts:greekLit:tlg5026.msA.hmt.normalized:');
  assert.deepEqual(unitText(t, sch, 0), [{ part: 'lemma', text: 'lem1' }, { part: 'comment', text: 'com1' }]);
  assert.deepEqual(unitText(t, sch, 2), [{ part: 'comment', text: 'com3' }]);
  const il = textUnits(idx.get('urn:cts:greekLit:tlg0012.tlg001.msA.normalized:'));
  assert.deepEqual(il.refs, ['1.title', '1.1', '1.2', '1.3', '2.1', '2.2']);
  assert.deepEqual(unitText(idx.get('urn:cts:greekLit:tlg0012.tlg001.msA.normalized:'), il, 1), [{ part: '', text: 'n1' }]);
});

test('resolveUnits: passages, ranges, books, and the parts of a three-level reference', () => {
  const il = textUnits(idx.get('urn:cts:greekLit:tlg0012.tlg001.msA.normalized:'));
  assert.deepEqual(resolveUnits(il, '1.2'), { start: 2, end: 2 });
  assert.deepEqual(resolveUnits(il, '1.1-1.3'), { start: 1, end: 3 });
  assert.deepEqual(resolveUnits(il, '2'), { start: 4, end: 5 });
  assert.ok('error' in resolveUnits(il, '7.1'));
  const an = textUnits(idx.get('urn:cts:greekLit:tlg7000.tlg001.msA.diplomatic:'));
  assert.deepEqual(an.refs, ['9.387.title', '9.387.1', '9.387.2', '9.385.1']);
  assert.deepEqual(resolveUnits(an, '9.387'), { start: 0, end: 2 });
  assert.deepEqual(resolveUnits(an, '9.387.1-9.385.1'), { start: 1, end: 3 });
  assert.deepEqual(resolveUnits(an, '9.387.1-2'), { start: 1, end: 2 });
  assert.deepEqual(resolveUnits(an, '9.387-9.385'), { start: 0, end: 3 });
  assert.deepEqual(resolveUnits(an, '9'), { start: 0, end: 3 });
  assert.ok('error' in resolveUnits(an, '9.386'));
  assert.ok('error' in resolveUnits(an, ''));
});

test('shiftRange moves by the number of passages shown; rangeRef names a range', () => {
  const il = textUnits(idx.get('urn:cts:greekLit:tlg0012.tlg001.msA.normalized:'));   // six units
  assert.deepEqual(shiftRange(il, { start: 1, end: 2 }, 1, 2), { start: 3, end: 4 });
  assert.deepEqual(shiftRange(il, { start: 3, end: 4 }, 1, 2), { start: 5, end: 5 }, 'the last range may be short');
  assert.equal(shiftRange(il, { start: 5, end: 5 }, 1, 2), null);
  assert.deepEqual(shiftRange(il, { start: 3, end: 4 }, -1, 2), { start: 1, end: 2 });
  assert.deepEqual(shiftRange(il, { start: 1, end: 1 }, -1, 3), { start: 0, end: 0 }, 'clamped at the start');
  assert.equal(shiftRange(il, { start: 0, end: 1 }, -1, 2), null);
  assert.deepEqual(shiftRange(il, { start: 4, end: 5 }, -1, 3), { start: 1, end: 3 }, 'the step, not the length of a short range');
  assert.equal(rangeRef(il, { start: 1, end: 3 }), '1.1-1.3');
  assert.equal(rangeRef(il, { start: 4, end: 4 }), '2.1');
});

test('exampleRefs', () => {
  const il = textUnits(idx.get('urn:cts:greekLit:tlg0012.tlg001.msA.normalized:'));
  assert.deepEqual(exampleRefs(il), { one: '1.title', range: '1.title-2.2', book: '1' });
  assert.deepEqual(exampleRefs({ refs: [] }), { one: '', range: '', book: '' });
});

test('scholiaOnRange: the scholia of each unit of an Iliad range', () => {
  const t = idx.get('urn:cts:greekLit:tlg0012.tlg001.msA.normalized:');
  const { spans } = commentarySpans(commentaryPairs(release), VA, t);
  const on = scholiaOnRange(spans, { start: 1, end: 3 });
  assert.deepEqual(on.get(1), [`${SCH}1.1`]);
  assert.deepEqual(on.get(2).sort(), [`${SCH}1.1`, `${SCH}1.2`]);
  assert.equal(on.get(4), undefined);
  assert.equal(scholiaOnRange(spans, { start: 4, end: 5 }).size, 0);
});

test('commentaryTargets and resolveTarget: the Iliad lines a scholion comments on', () => {
  const targets = commentaryTargets(commentaryPairs(release));
  assert.deepEqual(targets.get(`${SCH}1.1`), [`${VA}1.1-1.3`]);
  assert.deepEqual(targets.get(`${SCH}1.3`), [`${VA}13.UNKNOWN`, 'urn:cts:greekLit:tlg0012.tlg001.msB:1.1']);
  const r = resolveTarget(`${VA}1.1-1.3`, idx, 'normalized');
  assert.equal(r.start, 1); assert.equal(r.end, 3); assert.equal(r.text.urn, 'urn:cts:greekLit:tlg0012.tlg001.msA.normalized:');
  const w = resolveTarget(`${VA}1.1@word`, idx, 'diplomatic');
  assert.equal(w.sub, 'word'); assert.equal(w.ref, '1.1');
  assert.equal(w.text.urn, 'urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:', 'of the kind asked for');
  assert.ok('error' in resolveTarget(`${VA}13.UNKNOWN`, idx, 'normalized'));
  assert.equal(resolveTarget('urn:cts:greekLit:tlg0012.tlg001.e4:1.1', idx, 'normalized').error, 'no online text');
  assert.equal(resolveTarget('nonsense', idx, 'normalized').error, 'not a CTS URN');
  // a text with no normalized exemplar is shown in what it has
  assert.equal(resolveTarget('urn:cts:greekLit:tlg0012.tlg001.msB:1.1', idx, 'normalized').text.urn, 'urn:cts:greekLit:tlg0012.tlg001.msB.diplomatic:');
});

test('isIliadVersion', () => {
  assert.equal(isIliadVersion(VA), true);
  assert.equal(isIliadVersion(SCH), false);
  assert.equal(isIliadVersion(ANTH), false);
});

const REAL = new URL('../scratch/hmt-current.cex', import.meta.url);
test('real release: texts of the Venetus A, units of scholia and the Anthology', { skip: !existsSync(REAL) }, () => {
  const r = parseRelease(readFileSync(REAL, 'utf8'));
  const ix = buildTextIndex(r);
  const list = codexTexts(codices(r), indexPages(r).surfacesOf, ix, r.ctsCatalog());
  const va = list.find(x => x.codex.urn === 'urn:cite2:hmt:msA.v1:');
  assert.ok(va.texts.length >= 8, va.texts.map(t => t.label).join(', '));
  assert.ok(va.texts.some(t => t.version === VA));
  assert.ok(va.texts.some(t => t.version === ANTH));
  const sch = textUnits(ix.get('urn:cts:greekLit:tlg5026.msAint.hmt.normalized:'));
  assert.ok(sch.refs.length > 1000 && !sch.refs.some(x => /\.(lemma|comment)$/.test(x)));
  const il = textUnits(ix.get('urn:cts:greekLit:tlg0012.tlg001.msA.normalized:'));
  assert.deepEqual(resolveUnits(il, '1.1-1.10').end - resolveUnits(il, '1.1-1.10').start, 9);
  const pairs = commentaryPairs(r);
  const targets = commentaryTargets(pairs);
  const some = sch.refs.find(x => targets.has('urn:cts:greekLit:tlg5026.msAint.hmt:' + x));
  assert.ok(some);
  const t = resolveTarget(targets.get('urn:cts:greekLit:tlg5026.msAint.hmt:' + some)[0], ix, 'normalized');
  assert.ok(!('error' in t), JSON.stringify(t.error));
});
