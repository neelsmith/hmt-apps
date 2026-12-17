import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRelease } from '../src/hmt-release.js';
import { Hexameter, scanPassage, hexameterCex, HEXAMETER_COLUMNS } from '../src/hexameter.js';
import { scansionRecords, recordScansText, recordReading, caesuraIndexOf, SCANSION_MODEL } from '../src/scansion-data.js';
import { parseScanCex } from '../src/scan-merge.js';

const MS = 'urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:';
const L1 = 'Μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος';
const L2 = "οὐλομένην, ἣ μυρί' Ἀχαιοῖς ἄλγε' ἔθηκε,";
const L3 = "πολλὰς δ' ἰφθίμους ψυχὰς Ἄϊδι προΐαψεν";   // two readings
const COLL = 'urn:cite2:hmt:msA-scansion.v1:';

function release({ model = SCANSION_MODEL, rows }) {
  const cex = hexameterCex(rows, COLL).split('\n');
  return parseRelease([
    '#!cexversion', '3.0.0', '',
    '#!datamodels', 'Collection|Model|Label|Description', `${COLL}|${model}|Scansion|x`, '',
    '#!citedata', ...cex,
  ].join('\n'));
}
const rowsOf = (...pairs) => pairs.flatMap(([ref, text]) => scanPassage(MS, ref, text));

test('scansionRecords: only accepted records of collections that follow the scansion model, keyed by version-level passage', () => {
  const rows = rowsOf(['1.1', L1], ['1.2', L2], ['1.3', L3]);   // 1.1 and 1.2 accepted by default; 1.3 has two readings, not accepted
  rows[3].accepted = true;                                       // the second reading of 1.3
  const idx = scansionRecords(release({ rows }));
  assert.deepEqual([...idx.keys()], ['urn:cts:greekLit:tlg0012.tlg001.msA:1.1', 'urn:cts:greekLit:tlg0012.tlg001.msA:1.2', 'urn:cts:greekLit:tlg0012.tlg001.msA:1.3']);
  assert.equal(idx.get('urn:cts:greekLit:tlg0012.tlg001.msA:1.3').length, 1);
  assert.equal(idx.get('urn:cts:greekLit:tlg0012.tlg001.msA:1.3')[0].result, '2/2');
  // another model: nothing
  assert.equal(scansionRecords(release({ model: 'urn:cite2:hmt:datamodels.v1:other', rows })).size, 0);
  // not accepted at all
  rows.forEach(r => { r.accepted = false; });
  assert.equal(scansionRecords(release({ rows })).size, 0);
});

test('recordScansText: the text scanned is the text with the quantity marks left out and white space collapsed', () => {
  const [r] = scansionRecords(release({ rows: rowsOf(['1.1', L1]) })).get('urn:cts:greekLit:tlg0012.tlg001.msA:1.1');
  assert.ok(recordScansText(r, L1));
  assert.ok(recordScansText(r, 'Μῆνιν  ἄειδε θεὰ_ Πηληϊάδεω Ἀχιλῆος '));
  assert.ok(!recordScansText(r, L2));
});

test('recordReading: the record\'s own feet, syllables and caesura, each syllable with its value', () => {
  const [r] = scansionRecords(release({ rows: rowsOf(['1.1', L1]) })).get('urn:cts:greekLit:tlg0012.tlg001.msA:1.1');
  const v = recordReading(r);
  assert.ok(v.exact);
  assert.equal(v.syllables.map(s => s.q).join(''), '-uu-uu---uu-uu-x');
  assert.equal(v.syllables.length, 16);
  assert.equal(v.caesuraAfter, 6);
  assert.equal(v.syllables[6].text, 'ὰ');
  // the second reading of a line with two: the record says which
  const recs = rowsOf(['1.3', L3]); recs.forEach(x => { x.accepted = true; });
  const got = scansionRecords(release({ rows: recs })).get('urn:cts:greekLit:tlg0012.tlg001.msA:1.3');
  assert.equal(got.length, 2);
  const qs = got.map(g => recordReading(g).syllables.map(s => s.q).join(''));
  assert.notEqual(qs[0], qs[1]);
  assert.ok(got.every(g => recordReading(g).exact));
});

test('recordReading: an edited record is shown as it is; the caesura is the record\'s', () => {
  const [r] = scansionRecords(release({ rows: rowsOf(['1.1', L1]) })).get('urn:cts:greekLit:tlg0012.tlg001.msA:1.1');
  const edited = { ...r, foot2: '--', syll2: 'ει δε', caesura: '' };      // two syllables for a spondee
  const v = recordReading(edited);
  assert.ok(!v.exact);
  assert.equal(v.caesuraAfter, -1);
  assert.deepEqual(v.syllables.slice(3, 5).map(s => [s.text, s.q]), [['ει', '-'], ['δε', '-']]);
  // a foot whose syllables do not match its pattern in number is one block with the pattern above
  const odd = recordReading({ ...r, foot2: '-uu', syll2: 'ει δε' });
  const block = odd.syllables.find(s => s.qText);
  assert.equal(block.text, 'ει δε');
  assert.equal(block.qText, '–⏑⏑');
  assert.equal(odd.caesuraAfter, -1);
});

test('caesuraIndexOf: the foot and syllable of the foot', () => {
  const syl = ['a', 'b', 'c', 'd', 'e'].map((text, i) => ({ text, foot: i === 3 }));   // feet: abc | de
  assert.equal(caesuraIndexOf(syl, '1.2'), 1);
  assert.equal(caesuraIndexOf(syl, '2.1'), 3);
  assert.equal(caesuraIndexOf(syl, '3.1'), -1);
  assert.equal(caesuraIndexOf(syl, ''), -1);
  assert.equal(caesuraIndexOf(syl, 'x'), -1);
});
