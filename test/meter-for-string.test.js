import { test } from 'node:test';
import assert from 'node:assert/strict';
import { meterForMatches, matchedSyllables, TEMPLATE_FEET } from '../src/meter-for-string.js';
import { scanLineDisplay } from '../src/hexameter.js';
import { findMatches, parseQuery } from '../src/stringsearch.js';

const line = t => scanLineDisplay(t).readings[0];
const show = (text, q) => {
  const m = meterForMatches(text, line(text), findMatches(text, parseQuery(q)));
  return m && m.text;
};

test('the template', () => {
  assert.equal(TEMPLATE_FEET.join(' | '), '¯ ⏔ | ¯ ⏔ | ¯ ⏔ | ¯ ⏔ | ¯ ⏔ | ¯ ×');
});

test('a word that starts in one foot and ends in the next: the foot it is in is drawn as the line scans', () => {
  // θεὰ is 2.3–3.1: the foot before it is a dactyl, the foot after it a spondee
  assert.equal(show('Μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος', 'θεα'), '¯ ⏔ | ¯ ⏑ θε|ὰ ¯ | ¯ ⏔ | ¯ ⏔ | ¯ ×');
});

test('a long word covers several feet; the feet it does not touch stay as in the template', () => {
  const t = 'Μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος';
  const m = meterForMatches(t, line(t), findMatches(t, parseQuery('πηληιαδεω')));
  assert.ok(m);
  assert.deepEqual(m.words, ['Πηληϊάδεω']);
  const feet = m.feet.map(f => f.map(x => x.text).join(' '));
  assert.equal(feet.length, 6);
  assert.equal(feet[0], '¯ ⏔');            // untouched
  assert.equal(feet[1], '¯ ⏔');
  assert.ok(feet[2].includes('Πη'));        // foot 3 holds the start of the word
  assert.equal(feet[5], '¯ ×');
});

test('a word that fills whole feet is written in place of their slots', () => {
  const t = 'Μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος';
  assert.equal(show(t, 'αχιληοσ'), '¯ ⏔ | ¯ ⏔ | ¯ ⏔ | ¯ ⏔ | ¯ Ἀχι|λῆος');
  assert.equal(show(t, 'μηνιν'), 'Μῆνιν ⏑ | ¯ ⏔ | ¯ ⏔ | ¯ ⏔ | ¯ ⏔ | ¯ ×');
  assert.equal(show(t, 'πηληιαδεω'), '¯ ⏔ | ¯ ⏔ | ¯ Πη|ληϊά|δεω ⏑ ⏑ | ¯ ×');
});

test('a word that begins in the second slot of a dactyl: the breve before it is shown', () => {
  assert.equal(show('Ἀτρεΐδης τε ἄναξ ἀνδρῶν καὶ δῖος Ἀχιλλεύς', 'αναξ'), '¯ ⏔ | ¯ ⏑ ἄ|ναξ ¯ | ¯ ⏔ | ¯ ⏔ | ¯ ×');
});

test('a match that spans two words writes in both; a query that is in no word of the line gives no word', () => {
  const t = 'Μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος';
  const m = meterForMatches(t, line(t), findMatches(t, parseQuery('μηνιν αειδε')));
  assert.deepEqual(m.words, ['Μῆνιν', 'ἄειδε']);
  const none = meterForMatches(t, line(t), []);
  assert.equal(none.text, TEMPLATE_FEET.join(' | '));
});

test('the metrical range of the match', () => {
  const t = 'Μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος';
  const label = q => meterForMatches(t, line(t), findMatches(t, parseQuery(q))).label;
  assert.equal(label('θεα'), '2.3\u20133.1');
  assert.equal(label('μηνιν'), '1.1\u20131.2');
  assert.equal(label('μηνιν αειδε'), '1.1\u20132.2', 'two words that follow one another');
  assert.equal(meterForMatches(t, line(t), []).label, '');
});

test('a reading of another text gives null', () => {
  const t = 'Μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος';
  assert.equal(meterForMatches('Μῆνιν ἄειδε θεὰ', line(t), []), null);
});

test('the syllables of the matching words', () => {
  const t = 'Μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος';
  assert.deepEqual([...matchedSyllables(t, line(t), findMatches(t, parseQuery('θεα')))], [5, 6]);   // θε, ά
  assert.deepEqual([...matchedSyllables(t, line(t), [])], []);
  assert.equal(matchedSyllables('Μῆνιν', line(t), []), null);
});
