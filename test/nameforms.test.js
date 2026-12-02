import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRelease } from '../src/hmt-release.js';
import { readNames } from '../src/propernames.js';
import { textScope, pageScope, dseKeysOnPages } from '../src/scope.js';
import {
  foldForm, parseIndexPassage, formOccurrences, groupForms, sortNames, nameMatches,
  buildTextIndex, locateForm, textOf, partsAround,
} from '../src/nameforms.js';

const T = 'urn:cts:greekLit:tlg0012.tlg001.msA';
const S = 'urn:cts:greekLit:tlg5026.msA.hmt';
const CEX = `#!citecollections
URN|Description|Labelling property|Ordering property|License
urn:cite2:hmt:pers.v1:|Personal names|urn:cite2:hmt:pers.v1.label:||CC
urn:cite2:hmt:place.v1:|Place names|urn:cite2:hmt:place.v1.label:||CC
#!citedata
URN|mf|Character|Label|Description|Status|Redirect
urn:cite2:hmt:pers.v1:pers8|m|literary|Zeus|god|accepted|
urn:cite2:hmt:pers.v1:pers9|m|literary|Achilles|hero|accepted|
urn:cite2:hmt:pers.v1:pers10|m|literary|Achilles (dup)|old|rejected|urn:cite2:hmt:pers.v1:pers9
#!citedata
URN|Label|Description|Pleiades|Status|Redirect
urn:cite2:hmt:place.v1:place1|Troy|city|x|accepted|
#!citerelationset
urn|urn:cite2:hmt:persnameindex.v1:all
label|persons

passage|person
${T}:1.5@Διὸς|urn:cite2:hmt:pers.v1:pers8
${T}:1.9@Δῖος|urn:cite2:hmt:pers.v1:pers8
${T}:1.9@Δῖος|urn:cite2:hmt:pers.v1:pers8
${T}:2.1@Διὸς[1]|urn:cite2:hmt:pers.v1:pers8
${T}:2.1@Διὸς[2]|urn:cite2:hmt:pers.v1:pers8
${T}:2.2@Ζεὺς|urn:cite2:hmt:pers.v1:pers8
${T}:1.1@Ἀχιλῆος|urn:cite2:hmt:pers.v1:pers9
${T}:1.2@Ἀχιλλεύς|urn:cite2:hmt:pers.v1:pers10
${T}:1.3|urn:cite2:hmt:pers.v1:pers9
${S}:1.5.comment@Ἀχιλλεὺς|urn:cite2:hmt:pers.v1:pers9
#!citerelationset
urn|urn:cite2:hmt:placenameindex.v1:all
label|places

passage|place
${T}:1.3@Τροίην|urn:cite2:hmt:place.r1:place1
#!ctsdata
${T}.diplomatic:1.5|τὸ δὲ Διὸς ἐτελείετο βουλή
${T}.normalized:1.5|τὸ δὲ Διὸς ἐτελείετο βουλή
${T}.diplomatic:2.1|Διὸς καὶ Διὸς υἱός
${T}.diplomatic:1.1|Πηληϊάδεω Ἀχιλῆος
${S}.diplomatic:1.5.comment|ὅτι Ἀχιλλεὺς
#!citerelationset
urn|urn:cite2:hmt:hmtdse.v1:all
label|DSE

passage|imageroi|surface
${T}.diplomatic:1.5|urn:cite2:hmt:vaimg.2017a:VA012RN_0013@0.1,0.1,0.2,0.2|urn:cite2:hmt:msA.v1:12r
${S}.diplomatic:1.5.comment|urn:cite2:hmt:vaimg.2017a:VA012RN_0013@0.1,0.1,0.2,0.2|urn:cite2:hmt:msA.v1:12r
${T}.diplomatic:2.1|urn:cite2:hmt:vaimg.2017a:VA013RN_0014@0.1,0.1,0.2,0.2|urn:cite2:hmt:msA.v1:13r
`;

test('foldForm ignores accents, breathings, other diacritics, case and final sigma', () => {
  assert.equal(foldForm('Διὸς'), 'διοσ');
  assert.equal(foldForm('Δῖος'), 'διοσ');
  assert.equal(foldForm('Ἀχιλλεὺς'), 'αχιλλευσ');
  assert.equal(foldForm('ἈΧΙΛΛΕΎΣ'), 'αχιλλευσ');
  assert.equal(foldForm('ᾳ'), 'α');      // iota subscript is a combining mark
});

test('parseIndexPassage: form, occurrence number and passage', () => {
  assert.deepEqual(parseIndexPassage(`${T}:1.5@Διὸς`), { urn: `${T}:1.5`, key: `${T}:1.5`, form: 'Διὸς', n: 1 });
  assert.deepEqual(parseIndexPassage(`${T}:1.5@Διὸς[2]`), { urn: `${T}:1.5`, key: `${T}:1.5`, form: 'Διὸς', n: 2 });
  assert.deepEqual(parseIndexPassage(`${S}:1.5.comment@Ἀχιλλεὺς[3]`), { urn: `${S}:1.5.comment`, key: `${S}:1.5`, form: 'Ἀχιλλεὺς', n: 3 });
  assert.deepEqual(parseIndexPassage(`${T}:1.5`), { urn: `${T}:1.5`, key: `${T}:1.5`, form: null, n: 1 });
  assert.equal(parseIndexPassage('not a urn@x'), null);
});

test('readNames keeps every index row as an occurrence, names after redirects', () => {
  const names = readNames(parseRelease(CEX));
  assert.equal(names.occurrences.length, 11);
  assert.ok(names.occurrences.some(o => o.id === 'pers9' && o.passage === `${T}:1.2@Ἀχιλλεύς`));   // pers10 redirects to pers9
});

test('groupForms: counts by folded form, grouped by name id; repeated rows once', () => {
  const names = readNames(parseRelease(CEX));
  const { occurrences, duplicates } = formOccurrences(names);
  assert.equal(duplicates, 1);
  const groups = groupForms(names, occurrences);
  assert.deepEqual(groups.map(g => g.entry.label), ['Achilles', 'Zeus', 'Troy']);
  const zeus = groups.find(g => g.entry.id === 'pers8');
  assert.equal(zeus.total, 5);
  assert.deepEqual(zeus.forms.map(f => [f.fold, f.count]), [['διοσ', 4], ['ζευσ', 1]]);
  assert.equal(zeus.forms[0].display, 'Διὸς');              // the commonest spelling (3) over Δῖος (1)
  assert.deepEqual(zeus.forms[0].spellings, [['Διὸς', 3], ['Δῖος', 1]]);
  const ach = groups.find(g => g.entry.id === 'pers9');
  assert.deepEqual(ach.forms.map(f => [f.fold, f.count]), [['αχιλλευσ', 2], ['', 1], ['αχιληοσ', 1]].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'el')));
  assert.equal(ach.forms.find(f => f.fold === '').display, '');   // an index row without a form
});

test('sortNames and nameMatches', () => {
  const names = readNames(parseRelease(CEX));
  const groups = groupForms(names, formOccurrences(names).occurrences);
  assert.deepEqual(sortNames(groups, 'count').map(g => g.entry.id), ['pers8', 'pers9', 'place1']);
  assert.deepEqual(sortNames(groups, 'name').map(g => g.entry.label), ['Achilles', 'Troy', 'Zeus']);
  assert.deepEqual(groups.filter(g => nameMatches(g, 'ΔΙΟΣ')).map(g => g.entry.id), ['pers8']);   // accents and case ignored, a form
  assert.deepEqual(groups.filter(g => nameMatches(g, 'achil')).map(g => g.entry.id), ['pers9']);
  assert.deepEqual(groups.filter(g => nameMatches(g, 'place1')).map(g => g.entry.id), ['place1']);
  assert.equal(groups.every(g => nameMatches(g, '  ')), true);
});

test('locateForm finds the n-th occurrence of the literal string', () => {
  assert.deepEqual(locateForm('Διὸς καὶ Διὸς υἱός', 'Διὸς', 1), { start: 0, end: 4 });
  assert.deepEqual(locateForm('Διὸς καὶ Διὸς υἱός', 'Διὸς', 2), { start: 9, end: 13 });
  assert.equal(locateForm('Διὸς καὶ Διὸς υἱός', 'Διὸς', 3), null);
  assert.equal(locateForm('abc', '', 1), null);
});

test('textOf: the diplomatic text with the form located, else normalized, else the bare text', () => {
  const rel = parseRelease(CEX);
  const idx = buildTextIndex(rel.ctsData());
  const occ = (urn, form, n = 1) => ({ kind: 'pers', id: 'x', urn, key: urn, form, n });
  const a = textOf(idx, occ(`${T}:2.1`, 'Διὸς', 2));
  assert.equal(a.kind, 'diplomatic');
  assert.equal(a.urn, `${T}.diplomatic:2.1`);
  assert.deepEqual(a.at, { start: 9, end: 13 });
  const b = textOf(idx, occ(`${S}:1.5.comment`, 'Ἀχιλλεὺς'));      // a scholion keeps .comment
  assert.equal(b.text, 'ὅτι Ἀχιλλεὺς');
  const c = textOf(idx, occ(`${T}:1.5`, 'Ζεύς'));                    // not in the text
  assert.equal(c.at, null);
  assert.equal(c.kind, 'diplomatic');
  assert.equal(textOf(idx, occ(`${T}:9.9`, 'x')), null);
  assert.equal(textOf(idx, occ(`${T}:1.5`, null)).at, null);
});

test('partsAround marks the stretch and cuts long texts around it', () => {
  assert.deepEqual(partsAround('abc def', { start: 4, end: 7 }), [{ text: 'abc ', hit: false }, { text: 'def', hit: true }]);
  assert.deepEqual(partsAround('abc', null), [{ text: 'abc', hit: false }]);
  const long = 'x'.repeat(500) + 'NAME' + 'y'.repeat(500);
  const parts = partsAround(long, { start: 500, end: 504 }, 100);
  assert.equal(parts[0].text, '…');
  assert.ok(parts.some(p => p.hit && p.text === 'NAME'));
  assert.equal(parts[parts.length - 1].text, '…');
  assert.ok(parts.reduce((s, p) => s + p.text.length, 0) <= 102);
});

test('textScope: work, version, book, passage, range; exemplar names its version', () => {
  const has = (urn, key) => textScope(urn).has(key);
  assert.equal(has('urn:cts:greekLit:tlg0012.tlg001:', `${T}:1.5`), true);
  assert.equal(has('urn:cts:greekLit:tlg0012.tlg001:', `${S}:1.5`), false);
  assert.equal(has('urn:cts:greekLit:tlg0012:', `${T}:1.5`), true);                  // a text group
  assert.equal(has(`${T}:`, `${T}:1.5`), true);
  assert.equal(has('urn:cts:greekLit:tlg0012.tlg001.msB:', `${T}:1.5`), false);
  assert.equal(has(`${T}.diplomatic:`, `${T}:1.5`), true);
  assert.equal(has(`${S}:`, `${S}:1.5`), true);
  assert.equal(has(`${T}:1`, `${T}:1.5`), true);                                      // book
  assert.equal(has(`${T}:1`, `${T}:10.5`), false);
  assert.equal(has(`${T}:1.5`, `${T}:1.5`), true);
  assert.equal(has(`${T}:1.5`, `${T}:1.50`), false);
  assert.equal(has(`${S}:1.5`, `${S}:1.5.comment`), true);                            // parts of a scholion
  assert.equal(has(`${T}:1.5-1.9`, `${T}:1.7`), true);
  assert.equal(has(`${T}:1.5-1.9`, `${T}:1.10`), false);
  assert.equal(has(`${T}:1.5-1.9`, `${T}:1.4`), false);
  assert.equal(has(`${T}:1.5-2.2`, `${T}:2.1`), true);
  assert.equal(has(`${T}:1.5-2.2`, `${T}:2.3`), false);
  assert.equal(textScope('urn:cite2:hmt:msA.v1:'), null);
  assert.equal(textScope(null), null);
  assert.equal(textScope('not a urn'), null);
});

test('page and text scopes together pick the occurrences', () => {
  const rel = parseRelease(CEX);
  const names = readNames(rel);
  const all = formOccurrences(names).occurrences;
  const keys = dseKeysOnPages(rel.relationSets().find(r => r.urn.endsWith('hmtdse.v1:all')).rows, new Set(['urn:cite2:hmt:msA.v1:12r']));
  const onPage = all.filter(o => keys.has(o.key));
  assert.deepEqual(onPage.map(o => o.urn.replace('urn:cts:greekLit:', '')), ['tlg0012.tlg001.msA:1.5', 'tlg5026.msA.hmt:1.5.comment']);
  const scholia = textScope('urn:cts:greekLit:tlg5026:');
  assert.equal(onPage.filter(o => scholia.has(o.key)).length, 1);
  assert.equal(pageScope([{ urn: 'urn:cite2:hmt:msA.v1:', label: 'A', pages: [{ urn: 'urn:cite2:hmt:msA.v1:12r', label: '12r' }] }], 'urn:cite2:hmt:msA.v1:12r').kind, 'page');
});
