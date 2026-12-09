import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRelease } from '../src/hmt-release.js';
import { countCodePoints, usageRows, sortUsage, formatCodePoint, displayOf, totalCount } from '../src/charusage.js';

const CEX = `#!ctsdata
urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:1.1|μῆνιν ἄ
urn:cts:greekLit:tlg0012.tlg001.msA.normalized:1.1|μῆνιν ἄ ἄ
urn:cts:greekLit:tlg0012.tlg001.msB.diplomatic:1.1|μ𐅀\`
urn:cts:greekLit:tlg0012.tlg001.msB:1.1|zzz
`;

test('counts code points (not UTF-16 units) of diplomatic and normalized texts only', () => {
  const c = countCodePoints(parseRelease(CEX).ctsData());
  assert.deepEqual(c.passages, { diplomatic: 2, normalized: 1 });
  assert.deepEqual(c.texts, { diplomatic: 2, normalized: 1 });
  assert.equal(c.diplomatic.get(0x3bc), 2);          // μ in both diplomatic passages
  assert.equal(c.diplomatic.get(0x10140), 1);        // an astral code point is one code point
  assert.equal(c.diplomatic.has(0xd800), false);
  assert.equal(c.diplomatic.get(0x60), 1);
  assert.equal(c.normalized.get(0x3bc), 1);
  assert.equal(c.normalized.get(0x20), 2);
  assert.equal(c.diplomatic.has(0x7a), false);       // the exemplar-less version is not counted
});

test('usageRows: both adds the two kinds', () => {
  const c = countCodePoints(parseRelease(CEX).ctsData());
  const get = (rows, cp) => rows.find(r => r.cp === cp)?.count;
  assert.equal(get(usageRows(c, 'both'), 0x3bc), 3);
  assert.equal(get(usageRows(c, 'diplomatic'), 0x3bc), 2);
  assert.equal(get(usageRows(c, 'normalized'), 0x3bc), 1);
  assert.equal(totalCount(usageRows(c, 'both')), totalCount(usageRows(c, 'diplomatic')) + totalCount(usageRows(c, 'normalized')));
});

test('sortUsage by code point or by count, either way, ties by code point', () => {
  const rows = [{ cp: 5, count: 2 }, { cp: 1, count: 9 }, { cp: 3, count: 2 }];
  assert.deepEqual(sortUsage(rows, 'code', 'asc').map(r => r.cp), [1, 3, 5]);
  assert.deepEqual(sortUsage(rows, 'code', 'desc').map(r => r.cp), [5, 3, 1]);
  assert.deepEqual(sortUsage(rows, 'count', 'desc').map(r => r.cp), [1, 3, 5]);
  assert.deepEqual(sortUsage(rows, 'count', 'asc').map(r => r.cp), [3, 5, 1]);
  assert.deepEqual(rows.map(r => r.cp), [5, 1, 3]);   // the input is not changed
});

test('formatCodePoint and displayOf', () => {
  assert.equal(formatCodePoint(0x3b1), 'U+03B1');
  assert.equal(formatCodePoint(0x10140), 'U+10140');
  assert.deepEqual(displayOf(0x3b1), { text: 'α', plain: true });
  assert.deepEqual(displayOf(0x20), { text: '␣', plain: false });
  assert.deepEqual(displayOf(0xa0), { text: '␣', plain: false });
  assert.deepEqual(displayOf(0x0a), { text: '␊', plain: false });
  assert.deepEqual(displayOf(0x301), { text: '◌́', plain: true });
  assert.deepEqual(displayOf(0x200b), { text: '∅', plain: false });
});

import { passagesWith, highlightParts, parseCodePoint } from '../src/charusage.js';

test('passagesWith lists passages of the chosen kinds containing the character, with counts', () => {
  const ps = parseRelease(CEX).ctsData();
  const both = passagesWith(ps, 0x3bc, 'both');
  assert.deepEqual(both.map(p => [p.urn, p.kind, p.ref, p.count]), [
    ['urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:1.1', 'diplomatic', '1.1', 1],
    ['urn:cts:greekLit:tlg0012.tlg001.msA.normalized:1.1', 'normalized', '1.1', 1],
    ['urn:cts:greekLit:tlg0012.tlg001.msB.diplomatic:1.1', 'diplomatic', '1.1', 1],
  ]);
  assert.equal(both[0].version, 'urn:cts:greekLit:tlg0012.tlg001.msA:');
  assert.equal(passagesWith(ps, 0x3bc, 'normalized').length, 1);
  assert.equal(passagesWith(ps, 0x1f04, 'both')[1].count, 2);       // ἄ twice in the normalized passage
  assert.equal(passagesWith(ps, 0x7a, 'both').length, 0);           // only in the text without an exemplar
});

test('highlightParts marks every occurrence and cuts long texts around the first', () => {
  assert.deepEqual(highlightParts('abca', 0x61), [
    { text: 'a', hit: true }, { text: 'bc', hit: false }, { text: 'a', hit: true }]);
  const long = 'x'.repeat(1000) + 'ν' + 'y'.repeat(1000);
  const parts = highlightParts(long, 0x3bd, 100);
  assert.equal(parts[0].text, '…');
  assert.equal(parts.at(-1).text, '…');
  assert.equal(parts.filter(p => p.hit).length, 1);
  assert.ok(parts.map(p => p.text).join('').length <= 102);
});

test('parseCodePoint reads U+, bare hex and a single character', () => {
  assert.equal(parseCodePoint('U+03BD'), 0x3bd);
  assert.equal(parseCodePoint('03bd'), 0x3bd);
  assert.equal(parseCodePoint('ν'), 0x3bd);
  assert.equal(parseCodePoint('𐅀'), 0x10140);
  assert.equal(parseCodePoint('zz'), null);
  assert.equal(parseCodePoint('110000'), null);
  assert.equal(parseCodePoint(null), null);
});

import { unicodeName } from '../src/charusage.js';
import { UNICODE_NAMES } from '../src/unicode-names.js';

test('unicodeName gives the Unicode name; empty when the table lacks the character', () => {
  assert.equal(unicodeName(0x3bd), 'GREEK SMALL LETTER NU');
  assert.equal(unicodeName(0x20), 'SPACE');
  assert.equal(unicodeName(0x1f04), 'GREEK SMALL LETTER ALPHA WITH PSILI AND OXIA');
  assert.equal(unicodeName(0x10ffff), '');
  assert.equal(unicodeName(0x0), '');
  assert.ok(Object.keys(UNICODE_NAMES).length > 300);
});

import { isValidChar, invalidRows, unicodeBlock } from '../src/charusage.js';
import { textPages } from '../src/scope.js';
import { pageScope, dseKeysOnPages, passagesOnScope } from '../src/scope.js';

const CEX2 = `#!ctsdata
urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:1.1|aa
urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:1.2|bb
urn:cts:greekLit:tlg0012.tlg001.msA.normalized:1.1|aa
urn:cts:greekLit:tlg5026.msAint.hmt.diplomatic:1.1.lemma|cc
urn:cts:greekLit:tlg5026.msAint.hmt.diplomatic:1.1.comment|dd
urn:cts:greekLit:tlg0012.tlg001.msB.diplomatic:1.1|ee
#!citerelationset
urn|urn:cite2:hmt:hmtdse.v1:all
label|DSE
passage|imageroi|surface
urn:cts:greekLit:tlg0012.tlg001.msA:1.1|urn:cite2:hmt:vaimg.2017a:I1@0,0,1,1|urn:cite2:hmt:msA.v1:12r
urn:cts:greekLit:tlg0012.tlg001.msA:1.2|urn:cite2:hmt:vaimg.2017a:I2@0,0,1,1|urn:cite2:hmt:msA.v1:12v
urn:cts:greekLit:tlg5026.msAint.hmt:1.1.lemma|urn:cite2:hmt:vaimg.2017a:I1@0,0,1,1|urn:cite2:hmt:msA.v1:12r
urn:cts:greekLit:tlg0012.tlg001.msB:1.1|urn:cite2:hmt:vaimg.2017a:I3@0,0,1,1|urn:cite2:hmt:msB.v1:1r
`;
const CODICES = [
  { urn: 'urn:cite2:hmt:msA.v1:', label: 'Venetus A', pages: [{ urn: 'urn:cite2:hmt:msA.v1:12r', label: 'folio 12, recto' }, { urn: 'urn:cite2:hmt:msA.v1:12v', label: 'folio 12, verso' }] },
  { urn: 'urn:cite2:hmt:msB.v1:', label: 'Venetus B', pages: [{ urn: 'urn:cite2:hmt:msB.v1:1r', label: 'folio 1, recto' }] },
];

test('pageScope: a collection URN is a codex, a page URN a page, anything else null', () => {
  const c = pageScope(CODICES, 'urn:cite2:hmt:msA.v1:');
  assert.equal(c.kind, 'codex'); assert.equal(c.label, 'Venetus A'); assert.equal(c.pages.size, 2);
  const p = pageScope(CODICES, 'urn:cite2:hmt:msA.v1:12v');
  assert.equal(p.kind, 'page'); assert.equal(p.label, 'folio 12, verso'); assert.deepEqual([...p.pages], ['urn:cite2:hmt:msA.v1:12v']);
  assert.equal(pageScope(CODICES, 'urn:cite2:hmt:msC.v1:'), null);
  assert.equal(pageScope(CODICES, 'urn:cite2:hmt:msA.v1:99z'), null);
  assert.equal(pageScope(CODICES, null), null);
});

test('passagesOnScope keeps the passages (every exemplar) the DSE puts on the page or codex', () => {
  const rel = parseRelease(CEX2);
  const ps = rel.ctsData();
  const urns = scope => passagesOnScope(ps, rel, scope).map(p => p.urn.replace('urn:cts:greekLit:', ''));
  assert.deepEqual(urns(pageScope(CODICES, 'urn:cite2:hmt:msA.v1:12r')), [
    'tlg0012.tlg001.msA.diplomatic:1.1', 'tlg0012.tlg001.msA.normalized:1.1',
    'tlg5026.msAint.hmt.diplomatic:1.1.lemma', 'tlg5026.msAint.hmt.diplomatic:1.1.comment']);
  assert.equal(urns(pageScope(CODICES, 'urn:cite2:hmt:msA.v1:')).length, 5);
  assert.deepEqual(urns(pageScope(CODICES, 'urn:cite2:hmt:msB.v1:')), ['tlg0012.tlg001.msB.diplomatic:1.1']);
  assert.equal(dseKeysOnPages([], new Set(['x'])).size, 0);
});

test('isValidChar: the characters listed as valid in the Greek texts', () => {
  for (const cp of [0x20, 0x27, 0x60, 0x2C, 0x2E, 0x2B, 0x3A, 0x5E, 0xB6, 0x5F, 0x3A1, 0x3A3, 0x2E0C, 0x37E, 0x386, 0x388, 0x38A, 0x38C, 0x38E, 0x38F, 0x390, 0x3B1, 0x3CE, 0x1F00, 0x1F15, 0x1F59, 0x1FFC, 0x2021, 0x2051, 0x263E, 0x2645, 0x2653]) assert.ok(isValidChar(cp), cp.toString(16));
  // outside: other ASCII, a combining mark, a range gap, the end of a range, the wrong side of a block
  for (const cp of [0x41, 0x3A2, 0x28, 0x0301, 0x37F, 0x387, 0x38B, 0x3CF, 0x1F16, 0x1F58, 0x1F5A, 0x1FB5, 0x1FFD, 0x2022, 0x263D, 0x2654, 0x1D200]) assert.ok(!isValidChar(cp), cp.toString(16));
});

test('invalidRows: rows outside the valid set, with their occurrences', () => {
  const r = invalidRows([{ cp: 0x3B1, count: 5 }, { cp: 0x41, count: 2 }, { cp: 0x301, count: 3 }]);
  assert.deepEqual(r.rows.map(x => x.cp), [0x41, 0x301]);
  assert.equal(r.occurrences, 5);
});

test('unicodeBlock: the block of a code point', () => {
  assert.equal(unicodeBlock(0x41), 'Basic Latin');
  assert.equal(unicodeBlock(0x3B1), 'Greek and Coptic');
  assert.equal(unicodeBlock(0x1F00), 'Greek Extended');
  assert.equal(unicodeBlock(0x1FFF), 'Greek Extended');
  assert.equal(unicodeBlock(0x0301), 'Combining Diacritical Marks');
  assert.equal(unicodeBlock(0x1D200), 'Ancient Greek Musical Notation');
  assert.equal(unicodeBlock(0x10FFFF), 'Supplementary Private Use Area-B');
  assert.equal(unicodeBlock(0x110000), '');
  // every character the name table knows is in some block
  assert.ok(Object.keys(UNICODE_NAMES).every(cp => unicodeBlock(Number(cp))));
});

const CEX3 = `#!ctsdata
urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:1.1|a
urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:1.2|b
urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:2.1|c
urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:10.1|d
urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:11.1|e
urn:cts:greekLit:tlg0012.tlg001.msB.diplomatic:1.1|f
#!citerelationset
urn|urn:cite2:hmt:hmtdse.v1:all
label|DSE
passage|imageroi|surface
urn:cts:greekLit:tlg0012.tlg001.msA:1.1|urn:cite2:hmt:vaimg.2017a:I1@0,0,1,1|urn:cite2:hmt:msA.v1:1r
urn:cts:greekLit:tlg0012.tlg001.msA:1.2|urn:cite2:hmt:vaimg.2017a:I1@0,0,1,1|urn:cite2:hmt:msA.v1:1r
urn:cts:greekLit:tlg0012.tlg001.msA:2.1|urn:cite2:hmt:vaimg.2017a:I2@0,0,1,1|urn:cite2:hmt:msA.v1:1v
urn:cts:greekLit:tlg0012.tlg001.msA:10.1|urn:cite2:hmt:vaimg.2017a:I3@0,0,1,1|urn:cite2:hmt:msA.v1:2r
urn:cts:greekLit:tlg0012.tlg001.msA:11.1|urn:cite2:hmt:vaimg.2017a:I4@0,0,1,1|urn:cite2:hmt:msA.v1:2v
urn:cts:greekLit:tlg0012.tlg001.msB:1.1|urn:cite2:hmt:vaimg.2017a:I5@0,0,1,1|urn:cite2:hmt:msB.v1:1r
`;

test('textPages: the pages the DSE indexes a work, version or exemplar, with or without a passage, to', () => {
  const rows = parseRelease(CEX3).relationSets()[0].rows;
  const pages = u => { const t = textPages(rows, u); return t ? [...t.pages].map(x => x.replace('urn:cite2:hmt:', '')).sort() : null; };
  const W = 'urn:cts:greekLit:tlg0012.tlg001';
  assert.deepEqual(pages(`${W}:`), ['msA.v1:1r', 'msA.v1:1v', 'msA.v1:2r', 'msA.v1:2v', 'msB.v1:1r']);   // the whole work: every version
  assert.deepEqual(pages(`${W}.msA:`), ['msA.v1:1r', 'msA.v1:1v', 'msA.v1:2r', 'msA.v1:2v']);
  assert.deepEqual(pages(`${W}.msB.diplomatic:`), ['msB.v1:1r']);
  assert.equal(textPages(rows, `${W}.msA.diplomatic:`).exemplar, 'diplomatic');
  assert.equal(textPages(rows, `${W}.msA:`).exemplar, null);
  assert.equal(textPages(rows, `${W}.msA.normalized:1.1`).exemplar, 'normalized');
  assert.deepEqual(pages(`${W}.msA:1`), ['msA.v1:1r']);          // a book: 1 is not 10 or 11
  assert.deepEqual(pages(`${W}.msA:10`), ['msA.v1:2r']);
  assert.deepEqual(pages(`${W}.msA.diplomatic:2.1`), ['msA.v1:1v']);
  assert.deepEqual(pages(`${W}.msA:1.2-2.1`), ['msA.v1:1r', 'msA.v1:1v']);   // ranges, of passages and of books
  assert.deepEqual(pages(`${W}.msA:1-2`), ['msA.v1:1r', 'msA.v1:1v']);
  assert.deepEqual(pages(`${W}.msA:2-10`), ['msA.v1:1v', 'msA.v1:2r']);
  assert.equal(pages(`${W}.msA:3`), null);                        // no match, or not a CTS URN
  assert.equal(pages('urn:cite2:hmt:msA.v1:1r'), null);
  assert.equal(pages(''), null);
});
