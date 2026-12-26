import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSlotQuery, scannedLine, tokensAt } from '../src/string-for-meter.js';
import { scanLineDisplay } from '../src/hexameter.js';

const text = 'Μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος';
const line = scannedLine(text, scanLineDisplay(text).readings[0]);
// Μῆνιν 1.1–1.2, ἄειδε 1.3–2.2, θεὰ 2.3–3.1, Πηληϊάδεω 3.2–5.1, Ἀχιλῆος 5.2–6.2
const words = (q, mode) => tokensAt(line, parseSlotQuery(q).query, mode).map(t => t.text);

test('positions and ranges are read', () => {
  assert.deepEqual(parseSlotQuery('3.2'), { query: { from: '3.2', to: null } });
  assert.deepEqual(parseSlotQuery(' 3.2-5.2 '), { query: { from: '3.2', to: '5.2' } });
  assert.deepEqual(parseSlotQuery('3.2 \u2013 5.2'), { query: { from: '3.2', to: '5.2' } });
  for (const bad of ['', '3', '3.', '7.1', '0.1', '1.5', '3.2-', 'a.b', '3.2-5']) assert.ok('error' in parseSlotQuery(bad), bad);
});

test('the tokens of a line have their positions', () => {
  assert.deepEqual(line.tokens.map(t => t.label), ['1.1–1.2', '1.3–2.2', '2.3–3.1', '3.2–5.1', '5.2–6.2']);
  assert.equal(line.slots.length, 16);
});

test('a single position: begins (the default), ends, follows, precedes', () => {
  assert.deepEqual(words('3.2'), ['Πηληϊάδεω']);
  assert.deepEqual(words('3.2', 'begins'), ['Πηληϊάδεω']);
  assert.deepEqual(words('3.1', 'ends'), ['θεὰ']);
  assert.deepEqual(words('3.1', 'follows'), ['Πηληϊάδεω']);   // begins with the syllable after 3.1
  assert.deepEqual(words('3.2', 'precedes'), ['θεὰ']);       // ends with the syllable before 3.2
  assert.deepEqual(words('3.3'), [], 'no such syllable in this line');
  assert.deepEqual(words('1.1', 'precedes'), [], 'nothing before the first syllable');
  assert.deepEqual(words('6.2', 'follows'), [], 'nothing after the last');
});

test('a range: the tokens that begin and end there', () => {
  assert.deepEqual(words('3.2-5.1'), ['Πηληϊάδεω']);
  assert.deepEqual(words('3.2-5.2'), []);
  assert.deepEqual(words('1.1-1.2'), ['Μῆνιν']);
  assert.deepEqual(words('5.2-6.2', 'ends'), ['Ἀχιλῆος'], 'the mode does not matter for a range');
});

test('a line that is not the text of the reading is not scanned', () => {
  assert.equal(scannedLine('Μῆνιν ἄειδε', scanLineDisplay(text).readings[0]), null);
});
