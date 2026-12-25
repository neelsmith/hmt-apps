import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { parseRelease, collectionOfRowUrn } from '../src/hmt-release.js';
import { quireAnalyses, splitSheetId, QUIRE_MODEL, iliadRange, iliadRangeUrn, folioOf, quireFolios, locatePage } from '../src/quires.js';

const CEX = `#!datamodels
Collection|Model|Label|Description
urn:cite2:hmt:msA.v1:|urn:cite2:hmt:datamodels.v1:codexmodel|Codex|x
urn:cite2:hmt:vaquires.v1:|urn:cite2:hmt:quiremodel.v1:|Model of a quire analysis|Quire analysis of the Venetus A
urn:cite2:hmt:otherquires.v1:|urn:cite2:hmt:quiremodel.v1|Model of a quire analysis|No final colon, no codex
#!citecollections
URN|Description|Labelling property|Ordering property|License
urn:cite2:hmt:msA.v1:|Venetus A manuscript|urn:cite2:hmt:msA.v1.label:|urn:cite2:hmt:msA.v1.sequence:|CC
urn:cite2:hmt:vaquires.v1.sheet:|Quire analysis of Venetus A|urn:cite2:hmt:vaquires.v1.sheet:|urn:cite2:hmt:vaquires.v1.sequence:|CC
urn:cite2:hmt:otherquires.v1:|Quire analysis of another manuscript|urn:cite2:hmt:otherquires.v1.sheet:||CC
#!citedata
sequence|urn|rv|label|image
1|urn:cite2:hmt:msA.v1:12r|recto|Venetus A, folio 12, recto|urn:cite2:hmt:vaimg.2017a:I1
#!citedata
sheet|gathertype|extrecto|intverso|intrecto|extverso|sequence
urn:cite2:hmt:vaquires.v1:1.2|bifolio|urn:cite2:hmt:msA.v1:13r|urn:cite2:hmt:msA.v1:13v|urn:cite2:hmt:msA.v1:18r|urn:cite2:hmt:msA.v1:18v|2
urn:cite2:hmt:vaquires.v1:1.1|bifolio|urn:cite2:hmt:msA.v1:12r|urn:cite2:hmt:msA.v1:12v|urn:cite2:hmt:msA.v1:19r|urn:cite2:hmt:msA.v1:19v|1
urn:cite2:hmt:vaquires.v1:2.1|bifolio|urn:cite2:hmt:msA.v1:20r|||urn:cite2:hmt:msA.v1:27v|3
urn:cite2:hmt:vaquires.v1:oops|bifolio|||||4
#!citedata
urn|gathertype
urn:cite2:hmt:otherquires.v1:10.1|bifolio
urn:cite2:hmt:otherquires.v1:9.1|bifolio
`;

test('splitSheetId: the quire is the part before the first period', () => {
  assert.deepEqual(splitSheetId('3.4'), { quire: '3', sheet: '4' });
  assert.deepEqual(splitSheetId('12.1.b'), { quire: '12', sheet: '1.b' });
  assert.equal(splitSheetId('oops'), null);
  assert.equal(QUIRE_MODEL, 'urn:cite2:hmt:quiremodel.v1:');
});

test('collectionOfRowUrn: a property URN names its collection; a collection URN is its own', () => {
  assert.deepEqual(collectionOfRowUrn('urn:cite2:hmt:vaquires.v1.sheet:'), { collection: 'urn:cite2:hmt:vaquires.v1:', property: 'sheet' });
  assert.deepEqual(collectionOfRowUrn('urn:cite2:hmt:vaquires.v1:'), { collection: 'urn:cite2:hmt:vaquires.v1:', property: '' });
  assert.deepEqual(collectionOfRowUrn('urn:cite2:citebl:burney86pages.v1.urn:'), { collection: 'urn:cite2:citebl:burney86pages.v1:', property: 'urn' });
});

test('quireAnalyses: collections that follow the quire model, with their quires in the order of the data', () => {
  const list = quireAnalyses(parseRelease(CEX));
  assert.deepEqual(list.map(a => a.urn).sort(), ['urn:cite2:hmt:otherquires.v1:', 'urn:cite2:hmt:vaquires.v1:']);
  const va = list.find(a => a.urn === 'urn:cite2:hmt:vaquires.v1:');
  assert.equal(va.manuscript, 'Venetus A manuscript', 'named for the codex of the pages the sheets are made of');
  assert.equal(va.description, 'Quire analysis of Venetus A');
  assert.deepEqual(va.quires.map(q => q.label), ['Quire 1', 'Quire 2']);
  assert.deepEqual(va.quires[0].sheets.map(s => s.id), ['1.1', '1.2'], 'sheets in the order of `sequence`');
  assert.equal(va.quires[0].sheets[0].type, 'bifolio');
  assert.deepEqual(va.quires[0].sheets[0].pages, { extrecto: 'urn:cite2:hmt:msA.v1:12r', intverso: 'urn:cite2:hmt:msA.v1:12v', intrecto: 'urn:cite2:hmt:msA.v1:19r', extverso: 'urn:cite2:hmt:msA.v1:19v' });
  assert.deepEqual(va.quires[1].sheets[0].pages, { extrecto: 'urn:cite2:hmt:msA.v1:20r', intverso: '', intrecto: '', extverso: 'urn:cite2:hmt:msA.v1:27v' }, 'missing pages are empty');
  assert.equal(va.sheets, 3);
  assert.deepEqual(va.problems, ['urn:cite2:hmt:vaquires.v1:oops']);
  const other = list.find(a => a.urn === 'urn:cite2:hmt:otherquires.v1:');
  assert.equal(other.manuscript, 'Quire analysis of another manuscript', 'no codex: the description');
  assert.deepEqual(other.quires.map(q => q.id), ['10', '9'], 'no sequence: the order of the data, not numeric order');
});

test('quireAnalyses: a release with no quire model has none', () => {
  assert.deepEqual(quireAnalyses(parseRelease('#!cexversion\n3.0\n')), []);
});

const REAL = new URL('../scratch/hmt-2026o.cex', import.meta.url);
test('real archive: the Venetus A quires', { skip: !existsSync(REAL) }, () => {
  const va = quireAnalyses(parseRelease(readFileSync(REAL, 'utf8'))).find(a => /Venetus A/.test(a.manuscript));
  assert.ok(va);
  assert.deepEqual(va.problems, []);
  assert.equal(va.quires[0].label, 'Quire 1');
  assert.ok(va.quires.every(q => q.sheets.length > 0 && q.sheets.every(s => s.quire === q.id)));
  assert.equal(va.sheets, va.quires.reduce((t, q) => t + q.sheets.length, 0));
});

test('iliadRange: first to last Iliad line indexed on a page', () => {
  const il = ref => ({ passage: `urn:cts:greekLit:tlg0012.tlg001.msA:${ref}` });
  assert.equal(iliadRange([il('1.12'), il('1.5'), il('1.38')]), '1.5–1.38');
  assert.equal(iliadRange([il('2.40'), il('1.600'), il('1.611')]), '1.600–2.40');
  assert.equal(iliadRange([il('3.7'), il('3.7')]), '3.7');
  assert.equal(iliadRange([{ passage: 'urn:cts:greekLit:tlg5026.msA.hmt:1.5.comment' }, { passage: 'urn:cts:greekLit:tlg7000.tlg001.msA:9.387.3@x' }]), '', 'scholia and other texts are not counted');
  assert.equal(iliadRange([]), '');
});

test('folioOf: a page without its r or v', () => {
  assert.equal(folioOf('urn:cite2:hmt:msA.v1:12r'), '12');
  assert.equal(folioOf('urn:cite2:hmt:msA.v1:19v'), '19');
  assert.equal(folioOf(''), '');
});

test('quireFolios: the folios of a quire in codex order, the outer pairs bracketing the inner', () => {
  const list = quireAnalyses(parseRelease(CEX));
  const va = list.find(a => a.urn === 'urn:cite2:hmt:vaquires.v1:');
  const f1 = quireFolios(va.quires[0]);
  assert.deepEqual(f1.rows.map(r => r.folio), ['12', '13', '19', '18'].filter(x => x !== '19' && x !== '18').concat(['18', '19']));
  assert.deepEqual(f1.pairs, [{ sheet: 0, top: 0, bottom: 3 }, { sheet: 1, top: 1, bottom: 2 }]);
  assert.deepEqual(f1.rows.map(r => r.sheet), [0, 1, 1, 0]);
  assert.deepEqual([f1.rows[0].recto, f1.rows[0].verso], ['urn:cite2:hmt:msA.v1:12r', 'urn:cite2:hmt:msA.v1:12v']);
  assert.deepEqual([f1.rows[3].recto, f1.rows[3].verso], ['urn:cite2:hmt:msA.v1:19r', 'urn:cite2:hmt:msA.v1:19v']);
  const f2 = quireFolios(va.quires[1]);
  assert.deepEqual(f2.rows.map(r => r.folio), ['20', '27'], 'a page missing from the data does not hide its folio');
  assert.deepEqual(f2.pairs, [{ sheet: 0, top: 0, bottom: 1 }]);
});

test('quireFolios: a sheet with only one folio', () => {
  const q = { id: '9', label: 'Quire 9', sheets: [
    { urn: 'a', id: '9.1', quire: '9', sheet: '1', type: 'bifolio', pages: { extrecto: 'x:1r', intverso: 'x:1v', intrecto: 'x:4r', extverso: 'x:4v' } },
    { urn: 'b', id: '9.2', quire: '9', sheet: '2', type: 'folio', pages: { extrecto: 'x:2r', intverso: 'x:2v', intrecto: '', extverso: '' } },
  ] };
  const f = quireFolios(q);
  assert.deepEqual(f.rows.map(r => r.folio), ['1', '2', '4']);
  assert.deepEqual(f.pairs, [{ sheet: 0, top: 0, bottom: 2 }, { sheet: 1, top: 1, bottom: null }]);
});

test('iliadRangeUrn: the range as a CTS URN in the version of the regions', () => {
  const il = ref => ({ passage: `urn:cts:greekLit:tlg0012.tlg001.msA:${ref}` });
  assert.equal(iliadRangeUrn([il('1.12'), il('1.5'), il('1.38')]), 'urn:cts:greekLit:tlg0012.tlg001.msA:1.5-1.38');
  assert.equal(iliadRangeUrn([il('2.40'), il('1.600')]), 'urn:cts:greekLit:tlg0012.tlg001.msA:1.600-2.40');
  assert.equal(iliadRangeUrn([il('3.7')]), 'urn:cts:greekLit:tlg0012.tlg001.msA:3.7');
  assert.equal(iliadRangeUrn([{ passage: 'urn:cts:greekLit:tlg5026.msA.hmt:1.5' }]), '');
});

test('locatePage: a codex, or a page of one, to the manuscript and quire', () => {
  const list = quireAnalyses(parseRelease(CEX));
  const i = list.findIndex(a => a.urn === 'urn:cite2:hmt:vaquires.v1:');
  assert.equal(list[i].codex, 'urn:cite2:hmt:msA.v1:');
  assert.equal(list.find(a => a.urn === 'urn:cite2:hmt:otherquires.v1:').codex, '', 'no codex');
  assert.deepEqual(locatePage(list, 'urn:cite2:hmt:msA.v1:'), { index: i, quire: '', page: '' });
  assert.deepEqual(locatePage(list, 'urn:cite2:hmt:msA.v1:13v'), { index: i, quire: '1', page: 'urn:cite2:hmt:msA.v1:13v' });
  assert.deepEqual(locatePage(list, 'urn:cite2:hmt:msA.v1:27v'), { index: i, quire: '2', page: 'urn:cite2:hmt:msA.v1:27v' });
  assert.deepEqual(locatePage(list, 'urn:cite2:hmt:msA.v1:300r'), { index: i, quire: '', page: 'urn:cite2:hmt:msA.v1:300r' }, 'a page in no sheet: just the manuscript');
  assert.equal(locatePage(list, 'urn:cite2:hmt:msB.v1:12r'), null);
  assert.equal(locatePage(list, 'nonsense'), null);
});
