import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRelease } from '../src/hmt-release.js';
import { summarizeRelease } from '../src/release-summary.js';

const CEX = `#!citelibrary
name|Test
urn|urn:cite2:x:lib.v1:t
license|CC

#!ctscatalog
urn|citationScheme|groupName|workTitle|versionLabel|exemplarLabel|online|language
urn:cts:greekLit:tlg0012.tlg001.msA:|book/line|Homeric poems|Iliad|Venetus A||true|grc
urn:cts:greekLit:tlg0012.tlg001.msB:|book/line|Homeric poems|Iliad|Venetus B||false|grc
urn:cts:greekLit:tlg5026.msA.hmt:|book/scholion|Scholia|Scholia|Venetus A||true|grc

#!ctsdata
urn:cts:greekLit:tlg0012.tlg001.msA:1.1|μῆνιν
urn:cts:greekLit:tlg0012.tlg001.msA:1.2|οὐλομένην
urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:1.1|μῆνιν
urn:cts:greekLit:tlg0012.tlg001.msAB.x:1.1|not an exemplar of msA
urn:cts:greekLit:tlg9999.tlg001.x:1.1|orphan

#!datamodels
Collection|Model|Label|Description
urn:cite2:hmt:pageroi.v1:|urn:cite2:hmt:pagezones.v1:|Zones|x
urn:cite2:hmt:rel.v1:all|urn:cite2:hmt:datamodels.v1:m|Rel|x

#!citecollections
URN|Description|Labelling property|Ordering property|License
urn:cite2:hmt:pageroi.v1:|Page zones|urn:cite2:hmt:pageroi.v1.Label:||CC
urn:cite2:hmt:vaquires.v1.sheet:|Quires|urn:cite2:hmt:vaquires.v1.sheet:||CC

#!citeproperties
Property|Label|Type|Authority list
urn:cite2:hmt:pageroi.v1.PageZone:|Zone|Cite2Urn|
urn:cite2:hmt:pageroi.v1.Label:|Label|String|
urn:cite2:hmt:vaquires.v1.sheet:|Sheet|String|
urn:cite2:hmt:undoc.v1.p:|P|String|

#!citedata
PageZone|Label
urn:cite2:hmt:pageroi.v1:1|a
urn:cite2:hmt:pageroi.v1:2|b

#!citedata
sheet
urn:cite2:hmt:vaquires.v1:s1

#!citerelationset
urn|urn:cite2:hmt:rel.v1:all
label|Relations
a|b
1|2
3|4
`;

test('summarizeRelease: texts, collections and relation sets', () => {
  const s = summarizeRelease(parseRelease(CEX));
  assert.equal(s.library.name, 'Test');
  assert.deepEqual(s.texts.works.map(w => [w.title, w.versions.map(v => [v.versionLabel, v.online, v.passages])]),
    [['Iliad', [['Venetus A', true, 3], ['Venetus B', false, 0]]], ['Scholia', [['Venetus A', true, 0]]]]);
  assert.deepEqual([s.texts.versions, s.texts.online, s.texts.passages], [3, 2, 3]);
  assert.deepEqual(s.texts.works[0].versions[0].exemplars, [{ urn: 'urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:', passages: 1 }]);
  assert.deepEqual(s.texts.noData, ['urn:cts:greekLit:tlg0012.tlg001.msB:', 'urn:cts:greekLit:tlg5026.msA.hmt:']);
  assert.deepEqual(s.texts.noCatalog, [{ urn: 'urn:cts:greekLit:tlg0012.tlg001.msAB.x:', passages: 1 }, { urn: 'urn:cts:greekLit:tlg9999.tlg001.x:', passages: 1 }]);
  const byUrn = Object.fromEntries(s.collections.map(c => [c.urn, c]));
  assert.deepEqual(Object.keys(byUrn), ['urn:cite2:hmt:pageroi.v1:', 'urn:cite2:hmt:vaquires.v1:', 'urn:cite2:hmt:undoc.v1:']);
  const z = byUrn['urn:cite2:hmt:pageroi.v1:'];
  assert.deepEqual([z.description, z.objects, z.documented, z.models, z.properties.map(p => p.name)], ['Page zones', 2, true, ['urn:cite2:hmt:pagezones.v1:'], ['PageZone', 'Label']]);
  assert.equal(byUrn['urn:cite2:hmt:vaquires.v1:'].objects, 1);
  assert.equal(byUrn['urn:cite2:hmt:undoc.v1:'].documented, false);
  assert.deepEqual(s.relationSets.map(r => [r.urn, r.header, r.rows, r.models, r.sample]),
    [['urn:cite2:hmt:rel.v1:all', ['a', 'b'], 2, ['urn:cite2:hmt:datamodels.v1:m'], [['1', '2'], ['3', '4']]]]);
});
