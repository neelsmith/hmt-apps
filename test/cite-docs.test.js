import test from 'node:test';
import assert from 'node:assert/strict';
import { isCiteCollectionUrn, isCiteObjectUrn, propertyUrn, parseCitedata, guessCollection, guessType, documentationCex } from '../src/cite-docs.js';

const DATA = `sequence|image|urn|rv|label
2|urn:cite2:citebl:burney86imgs.v1:burney_ms_86_f001r|urn:cite2:citebl:burney86pages.v1:1r|recto|British Library, Burney 86, folio 1 recto
3|urn:cite2:citebl:burney86imgs.v1:burney_ms_86_f001v|urn:cite2:citebl:burney86pages.v1:1v|verso|British Library, Burney 86, folio 1 verso
`;

test('URN shapes and property URNs', () => {
  assert.ok(isCiteCollectionUrn('urn:cite2:citebl:burney86pages.v1:'));
  assert.ok(!isCiteCollectionUrn('urn:cite2:citebl:burney86pages.v1:1r'));
  assert.ok(isCiteObjectUrn('urn:cite2:citebl:burney86pages.v1:1r'));
  assert.ok(!isCiteObjectUrn('urn:cite2:citebl:burney86pages.v1:'));
  assert.equal(propertyUrn('urn:cite2:citebl:burney86pages.v1:', 'sequence'), 'urn:cite2:citebl:burney86pages.v1.sequence:');
});

test('parseCitedata: header, rows, comments, blank lines, a #!citedata heading; and what it refuses', () => {
  const t = parseCitedata('#!citedata\n// c\n' + DATA + '\n');
  assert.deepEqual(t.header, ['sequence', 'image', 'urn', 'rv', 'label']);
  assert.equal(t.rows.length, 2);
  assert.equal(t.lines.length, 3);
  assert.throws(() => parseCitedata(''), /no header/);
  assert.throws(() => parseCitedata('a|b|a\n1|2|3'), /"a" twice/);
  assert.throws(() => parseCitedata('a||c\n1|2|3'), /empty column/);
  assert.throws(() => parseCitedata('a|b\n1|2\n1|2|3'), /line 3 has 3 values/);
});

test('guessCollection: the urn column of object-level URNs gives the collection', () => {
  const { header, rows } = parseCitedata(DATA);
  assert.deepEqual(guessCollection(header, rows), { collection: 'urn:cite2:citebl:burney86pages.v1:', column: 'urn', mixed: false, outside: 0 });
  // no column called urn: the first column that is all object-level URNs
  const g = guessCollection(['n', 'obj'], [['1', 'urn:cite2:a:b.v1:x'], ['2', 'urn:cite2:a:b.v1:y']]);
  assert.equal(g.collection, 'urn:cite2:a:b.v1:');
  assert.equal(g.column, 'obj');
  // several collections: the commonest, flagged
  const m = guessCollection(['urn'], [['urn:cite2:a:b.v1:x'], ['urn:cite2:a:b.v1:y'], ['urn:cite2:a:c.v1:z']]);
  assert.deepEqual([m.collection, m.mixed, m.outside], ['urn:cite2:a:b.v1:', true, 1]);
  // none
  assert.equal(guessCollection(['a'], [['x']]).collection, '');
  assert.equal(guessCollection(['urn'], [['urn:cite2:a:b.v1:x'], ['oops']]).collection, '');
  assert.equal(guessCollection(['urn'], []).collection, '');
});

test('guessType', () => {
  assert.equal(guessType(['2', '3', '-4.5']), 'number');
  assert.equal(guessType(['true', 'False']), 'boolean');
  assert.equal(guessType(['1r', '2']), 'string');
  assert.equal(guessType(['2', '']), 'string');
  assert.equal(guessType([]), 'string');
});

test('documentationCex: blocks in order, a blank line between them, property URNs from the collection; citedata last if asked', () => {
  const { header, lines } = parseCitedata(DATA);
  const doc = {
    collection: 'urn:cite2:citebl:burney86pages.v1:',
    model: { model: '', label: '', description: '' },
    collectionRow: { description: 'Pages | of Burney 86', labelling: 'label', ordering: 'sequence', license: 'CC-attribution-share-alike' },
    properties: header.map(name => ({ name, label: '', type: name === 'sequence' ? 'number' : 'string', authority: '' })),
  };
  const out = documentationCex(doc);
  assert.equal(out, [
    '#!datamodels',
    'Collection|Model|Label|Description',
    'urn:cite2:citebl:burney86pages.v1:|||',
    '',
    '#!citecollections',
    'URN|Description|Labelling property|Ordering property|License',
    'urn:cite2:citebl:burney86pages.v1:|Pages of Burney 86|urn:cite2:citebl:burney86pages.v1.label:|urn:cite2:citebl:burney86pages.v1.sequence:|CC-attribution-share-alike',
    '',
    '#!citeproperties',
    'Property|Label|Type|Authority list',
    'urn:cite2:citebl:burney86pages.v1.sequence:||number|',
    'urn:cite2:citebl:burney86pages.v1.image:||string|',
    'urn:cite2:citebl:burney86pages.v1.urn:||string|',
    'urn:cite2:citebl:burney86pages.v1.rv:||string|',
    'urn:cite2:citebl:burney86pages.v1.label:||string|',
    '',
  ].join('\n'));
  const withData = documentationCex({ ...doc, data: { lines } });
  assert.ok(withData.startsWith(out + '\n#!citedata\nsequence|image|urn|rv|label\n2|urn:cite2:citebl:burney86imgs.v1:'));
  assert.ok(withData.endsWith('folio 1 verso\n'));
  assert.equal(documentationCex({ ...doc, collectionRow: { ...doc.collectionRow, labelling: '', ordering: '' } }).includes('|urn:cite2:citebl:burney86pages.v1.label:'), false);
});

test('documentationCex: with an id property the citecollections URN is the property URN, the datamodels row keeps the collection URN', () => {
  const out = documentationCex({
    collection: 'urn:cite2:hmt:vaquires.v1:', idProperty: 'sheet',
    model: { model: 'urn:cite2:hmt:quiremodel.v1:', label: 'm', description: 'd' },
    collectionRow: { description: 'q', labelling: 'sheet', ordering: '', license: 'x' },
    properties: [{ name: 'sheet', label: 'Sheet', type: 'string', authority: '' }],
  });
  assert.match(out, /#!datamodels\nCollection\|Model\|Label\|Description\nurn:cite2:hmt:vaquires\.v1:\|/);
  assert.match(out, /URN\|Description[^\n]*\nurn:cite2:hmt:vaquires\.v1\.sheet:\|q\|/);
});
