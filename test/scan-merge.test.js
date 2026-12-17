import test from 'node:test';
import assert from 'node:assert/strict';
import { HEXAMETER_COLUMNS, scanPassage, hexameterCex } from '../src/hexameter.js';
const COLL = 'urn:cite2:hmt:msA-scansion.v1:';
import { parseScanCex, mergeScansions, collectionOfRows } from '../src/scan-merge.js';

const MS = 'urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:';
const L1 = 'Μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος';
const L2 = "οὐλομένην, ἣ μυρί' Ἀχαιοῖς ἄλγε' ἔθηκε,";
const L3 = "πολλὰς δ' ἰφθίμους ψυχὰς Ἄϊδι προΐαψεν";   // two readings
const rows = (...pairs) => pairs.flatMap(([ref, text]) => scanPassage(MS, ref, text));
const urns = rs => rs.map(r => `${r.ref}:${r.result}:${r.accepted ? 'T' : 'F'}`).join(' ');
const summary = m => `${m.counts.added}/${m.counts.replacedText}/${m.counts.replacedAnalysis}/${m.counts.unchanged}/${m.counts.acceptedKept}/${m.counts.acceptedDiffers}/${m.counts.onlyOld}`;
const caes = m => `${m.counts.caesuraKept}/${m.counts.caesuraReplaced}`;

test('parseScanCex reads what hexameterCex writes, with refs, in any column order; and refuses other files', () => {
  const written = rows(['1.1', L1], ['1.3', L3]);
  const back = parseScanCex(hexameterCex(written, COLL));
  assert.equal(back.length, written.length);
  assert.deepEqual(back.map(r => r.ref), ['1.1', '1.3', '1.3']);
  assert.deepEqual(back.map(r => r.accepted), written.map(r => r.accepted));
  assert.equal(back[0].syll3, written[0].syll3);
  // reordered columns, a BOM, CRLF, a blank line and a comment
  const cols = ['urn', ...HEXAMETER_COLUMNS].reverse();
  const line = r => cols.map(c => c === 'accepted' ? String(r.accepted) : c === 'urn' ? COLL + '1' : r[c]).join('|');
  const text = '﻿// scansions\r\n' + cols.join('|') + '\r\n\r\n' + written.map(line).join('\r\n') + '\r\n';
  assert.deepEqual(parseScanCex(text).map(r => r.texturn), written.map(r => r.texturn));
  assert.equal(back[0].urn, COLL + '1');                  // the file's CITE2 URN is kept, to find the collection
  assert.equal(collectionOfRows(back), COLL);
  assert.deepEqual(back.map(r => r.urn), [COLL + '1', COLL + '2a', COLL + '2b']);
  assert.throws(() => parseScanCex(''), /empty/);
  assert.throws(() => parseScanCex('a|b|c\n1|2|3'), /header/);
  assert.throws(() => parseScanCex(HEXAMETER_COLUMNS.join('|') + '|extra\n'), /unknown: extra/);
  assert.throws(() => parseScanCex(HEXAMETER_COLUMNS.join('|') + '\ntrue|x'), /line 2 has 2 values/);
  // an older file has the text URN in `urn`, and no collection URN
  const legacy = hexameterCex(written, COLL).split('\n').map(l => l.split('|').filter((_, i) => i !== 0).join('|')).join('\n').replace('accepted|texturn', 'accepted|urn');
  const old = parseScanCex(legacy);
  assert.deepEqual(old.map(r => r.texturn), written.map(r => r.texturn));
  assert.equal(collectionOfRows(old), '');
  assert.equal(old[0].ref, '1.1');
  assert.throws(() => parseScanCex(hexameterCex(written, COLL).replace(/^([^|]*)\|true/m, '$1|yes')), /not true or false/);
});

test('merge: passage only in the new file is added; only in the old is kept; order is the new file then old-only', () => {
  const m = mergeScansions(rows(['1.2', L2], ['1.9', L1]), rows(['1.1', L1], ['1.2', L2]));
  assert.equal(summary(m), '1/0/0/1/0/0/1');
  assert.deepEqual(m.rows.map(r => r.ref), ['1.1', '1.2', '1.9']);
  assert.deepEqual(m.changes.added, [rows(['1.1', L1])[0].texturn]);
});

test('merge rule 1: a different text replaces the old rows, whatever they held', () => {
  const old = rows(['1.3', L3]);                  // two readings
  old.forEach(r => { r.accepted = true; });
  const m = mergeScansions(old, rows(['1.3', L1]));      // another text under the same URN: one reading
  assert.equal(summary(m), '0/1/0/0/0/0/0');
  assert.equal(urns(m.rows), '1.3:1/1:T');
  assert.equal(m.rows[0].text, L1);
});

test('merge rule 2a: same text and analysis: the old accepted is kept; edits of accepted only', () => {
  const nw = rows(['1.1', L1], ['1.2', L2], ['1.3', L3]);
  const old = rows(['1.1', L1], ['1.2', L2], ['1.3', L3]);
  old[0].accepted = false;     // new has true
  nw[1].accepted = false;      // old has true
  old[2].accepted = true; // 1.3 reading 1 (new false by default)
  const m = mergeScansions(old, nw);
  assert.equal(summary(m), '0/0/0/0/2/1/0');          // 1.2 and 1.3 keep an old true; 1.1 keeps an old false
  assert.equal(urns(m.rows), '1.1:1/1:F 1.2:1/1:T 1.3:1/2:T 1.3:2/2:F');
  const same = mergeScansions(rows(['1.1', L1]), rows(['1.1', L1]));
  assert.equal(summary(same), '0/0/0/1/0/0/0');
});

test('merge rule 2b: same text, different analysis: the new rows replace the old (including the accepted of the new)', () => {
  const old = rows(['1.1', L1], ['1.3', L3]);
  old.forEach(r => { r.accepted = true; });
  old[0].foot2 = '--';                       // an edit of the analysis
  old[1].syll1 = old[1].syll1 + ' ';         // another edit
  const m = mergeScansions(old, rows(['1.1', L1], ['1.3', L3]));
  assert.equal(summary(m), '0/0/2/0/0/0/0');
  assert.equal(urns(m.rows), '1.1:1/1:T 1.3:1/2:F 1.3:2/2:F');
  assert.equal(m.rows[0].foot2, '-uu');
  // a different number of readings is a different analysis
  const one = mergeScansions(rows(['1.3', L3]).slice(0, 1), rows(['1.3', L3]));
  assert.equal(summary(one), '0/0/1/0/0/0/0');
  assert.equal(one.rows.length, 2);
});

test('merge: references are arbitrary strings; passages are matched by URN, whatever the order', () => {
  const old = rows(['1.2', L2], ['1.1', L1]);
  const m = mergeScansions(old, rows(['1.1', L1], ['1.2', L2]));
  assert.deepEqual(m.rows.map(r => r.ref), ['1.1', '1.2']);
  assert.equal(summary(m), '0/0/0/2/0/0/0');
  assert.equal(m.counts.passages, 2);
});

test('merge returns copies: changing the result does not change the inputs', () => {
  const old = rows(['1.1', L1]), nw = rows(['1.1', L1]);
  const m = mergeScansions(old, nw);
  m.rows[0].text = 'changed';
  assert.equal(old[0].text, L1);
  assert.equal(nw[0].text, L1);
});

test('merge rule 2b: same text and syllables, only the caesura differs: keep the old if accepted, else take the new', () => {
  const nw = rows(['1.1', L1], ['1.2', L2], ['1.3', L3]);
  const old = rows(['1.1', L1], ['1.2', L2], ['1.3', L3]);
  old.forEach(r => { r.caesura = '9.9'; });          // every old caesura differs
  old[0].accepted = true;                             // 1.1: kept
  old[1].accepted = false;                            // 1.2: replaced by the new (accepted true there)
  old[2].accepted = true; old[3].accepted = false;    // 1.3: first reading kept, second replaced
  const m = mergeScansions(old, nw);
  assert.equal(caes(m), '1/2');
  assert.equal(summary(m), '0/0/0/0/0/0/0');
  assert.deepEqual(m.rows.map(r => r.caesura), ['9.9', nw[1].caesura, '9.9', nw[3].caesura]);
  assert.equal(urns(m.rows), '1.1:1/1:T 1.2:1/1:T 1.3:1/2:T 1.3:2/2:F');
  // the caesura alone differs and the old rows are all accepted: kept, counted as such
  const kept = mergeScansions(old.map(r => ({ ...r, accepted: true })), nw);
  assert.equal(caes(kept), '3/0');
});

test('merge rule 2c: a difference in syllables or meter beats a caesura difference', () => {
  const nw = rows(['1.1', L1]);
  const old = rows(['1.1', L1]);
  old[0].accepted = true; old[0].caesura = '9.9'; old[0].syll2 = 'changed';
  const m = mergeScansions(old, nw);
  assert.equal(summary(m), '0/0/1/0/0/0/0');
  assert.equal(m.rows[0].syll2, nw[0].syll2);
  assert.equal(m.rows[0].caesura, nw[0].caesura);
});
