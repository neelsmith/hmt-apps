import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { parseRelease } from '../src/hmt-release.js';
import { checkDataModels } from '../src/datamodel-check.js';

const M = 'urn:cite2:hmt:datamodels.v1:codexmodel';
const CEX = `#!datamodels
Collection|Model|Label|Description
urn:cite2:hmt:aa.v1:|${M}|Codex|x
urn:cite2:hmt:bb.v1:|${M}|Codex|x
urn:cite2:hmt:cc.v1:|${M}|Codex|x
urn:cite2:hmt:aa.v1:|${M}|Codex|duplicate row
urn:cite2:hmt:nodata.v1:|${M}|Codex|x
urn:cite2:hmt:ghost.v1:|${M}|Codex|not documented anywhere
urn:cite2:hmt:q.v1:|urn:cite2:hmt:quiremodel.v1:|Quires|x
urn:cite2:hmt:rel.v1:one|urn:cite2:hmt:datamodels.v1:textonpage|Index|x
urn:cite2:hmt:rel.v1:two|urn:cite2:hmt:datamodels.v1:textonpage|Index|x
#!citecollections
URN|Description|Labelling property|Ordering property|License
urn:cite2:hmt:aa.v1:|Codex A|urn:cite2:hmt:aa.v1.label:|urn:cite2:hmt:aa.v1.sequence:|CC
urn:cite2:hmt:bb.v1:|Codex B|urn:cite2:hmt:bb.v1.label:||CC
urn:cite2:hmt:cc.v1:|Codex C|urn:cite2:hmt:cc.v1.label:||CC
urn:cite2:hmt:nodata.v1:|No data|urn:cite2:hmt:nodata.v1.label:||CC
urn:cite2:hmt:q.v1.sheet:|Quires|urn:cite2:hmt:q.v1.sheet:||CC
urn:cite2:hmt:lonely.v1:|Lonely collection|urn:cite2:hmt:lonely.v1.label:||CC
#!citeproperties
Property|Label|Type|Authority list
urn:cite2:hmt:aa.v1.urn:|URN|Cite2UrnType|
urn:cite2:hmt:aa.v1.label:|Label|StringType|
urn:cite2:hmt:aa.v1.sequence:|Sequence|NumericType|
urn:cite2:hmt:bb.v1.urn:|URN|Cite2UrnType|
urn:cite2:hmt:bb.v1.label:|Label|StringType|
urn:cite2:hmt:bb.v1.sequence:|Sequence|StringType|
urn:cite2:hmt:cc.v1.urn:|URN|Cite2UrnType|
urn:cite2:hmt:cc.v1.label:|Label|StringType|
urn:cite2:hmt:cc.v1.extra:|Documented, not in the data|StringType|
urn:cite2:hmt:q.v1.sheet:|ID|StringType|
urn:cite2:hmt:q.v1.gathertype:|Type|StringType|
#!citedata
urn|label|sequence
urn:cite2:hmt:aa.v1:1|one|1
#!citedata
urn|sequence|label
urn:cite2:hmt:bb.v1:1|1|one
#!citedata
urn|label|undocumented
urn:cite2:hmt:cc.v1:1|one|x
#!citedata
sheet|gathertype
urn:cite2:hmt:q.v1:1.1|bifolio
#!citedata
urn|label
urn:cite2:hmt:lonely.v1:1|one
#!citerelationset
urn|urn:cite2:hmt:rel.v1:one
label|One
passage|page
a|b
#!citerelationset
urn|urn:cite2:hmt:rel.v1:two
label|Two
passage|surface
a|b
`;

const kinds = m => m.findings.map(f => f.kind).sort();

test('checkDataModels: findings for the collections of a model, and across them', () => {
  const c = checkDataModels(parseRelease(CEX));
  const codex = c.models.find(m => m.model === M);
  assert.equal(codex.implementers.length, 5, 'the duplicate row is not another collection');
  assert.deepEqual(kinds(codex), [
    'column-differs', 'column-differs', 'duplicate-row', 'header-undocumented', 'no-data',
    'property-differs', 'property-differs', 'property-not-in-header', 'type-differs', 'undocumented-collection',
  ].sort());
  const msg = k => codex.findings.filter(f => f.kind === k).map(f => f.message).join('\n');
  assert.match(msg('header-undocumented'), /cc\.v1.*undocumented/);
  assert.match(msg('property-not-in-header'), /cc\.v1.*extra/);
  assert.match(msg('type-differs'), /“sequence”.*NumericType.*StringType/);
  assert.match(msg('undocumented-collection'), /ghost\.v1/);
  assert.match(msg('no-data'), /nodata\.v1/);
});

test('checkDataModels: a collection whose URN names the property that holds the object URNs, with a data column of that name', () => {
  const q = checkDataModels(parseRelease(CEX)).models.find(m => m.model === 'urn:cite2:hmt:quiremodel.v1:');
  assert.deepEqual(q.findings, []);
  assert.deepEqual(q.implementers[0].headers, [['sheet', 'gathertype']]);
  assert.equal(q.implementers[0].description, 'Quires');
});

test('checkDataModels: relation sets of a model are compared by their header lines', () => {
  const r = checkDataModels(parseRelease(CEX)).models.find(m => m.model === 'urn:cite2:hmt:datamodels.v1:textonpage');
  assert.deepEqual(r.implementers.map(i => i.kind), ['relation set', 'relation set']);
  assert.deepEqual(kinds(r), ['relation-header-differs']);
});

test('checkDataModels: collections that no datamodels row names', () => {
  const c = checkDataModels(parseRelease(CEX));
  assert.deepEqual(c.noModel.map(x => x.urn), ['urn:cite2:hmt:lonely.v1:']);
  assert.equal(c.noModel[0].description, 'Lonely collection');
  assert.deepEqual(c.noModel[0].where, ['citecollections', 'citedata']);
  assert.equal(c.findings, c.models.reduce((t, m) => t + m.findings.length, 0));
});

test('checkDataModels: a release without datamodels or collections', () => {
  const c = checkDataModels(parseRelease('#!cexversion\n3.0\n'));
  assert.deepEqual([c.models.length, c.noModel.length, c.collections, c.findings], [0, 0, 0, 0]);
});

const REAL = new URL('../scratch/hmt-2026o.cex', import.meta.url);
test('real release: every model is checked and the collections without a model are listed', { skip: !existsSync(REAL) }, () => {
  const rel = parseRelease(readFileSync(REAL, 'utf8'));
  const c = checkDataModels(rel);
  assert.equal(c.models.length, new Set(rel.dataModels().map(d => d.model)).size);
  const modelled = new Set(c.models.flatMap(m => m.implementers.map(i => i.urn)));
  for (const x of c.noModel) assert.ok(!modelled.has(x.urn), x.urn);
  assert.ok(c.models.every(m => m.implementers.length > 0));
  assert.ok(c.collections >= c.noModel.length);
});

test('checkDataModels: a collection whose data has no urn column, the object URNs being in a column named for a documented property', () => {
  const c = checkDataModels(parseRelease(`#!datamodels
Collection|Model|Label|Description
urn:cite2:hmt:pageroi.v1:|urn:cite2:hmt:pagezones.v1:|Zones|Zones

#!citecollections
URN|Description|Labelling property|Ordering property|License
urn:cite2:hmt:pageroi.v1:|Zones|urn:cite2:hmt:pageroi.v1.Label:||CC

#!citeproperties
Property|Label|Type|Authority list
urn:cite2:hmt:pageroi.v1.PageZone:|Zone|Cite2Urn|
urn:cite2:hmt:pageroi.v1.Folio:|Page|Cite2Urn|
urn:cite2:hmt:pageroi.v1.Label:|Label|String|

#!citedata
PageZone|Folio|Label
urn:cite2:hmt:pageroi.v1:1|urn:cite2:hmt:msA.v1:12r|x
`));
  const m = c.models.find(x => x.model === 'urn:cite2:hmt:pagezones.v1:');
  assert.deepEqual(m.findings, []);
  assert.deepEqual(m.implementers[0].headers, [['PageZone', 'Folio', 'Label']]);
});
