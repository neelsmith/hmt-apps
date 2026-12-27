import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLemmata } from '../src/lemmata.js';
import { iliadVersionIndexes } from '../src/meter-for-lemma.js';
import { compareSlots, wordsBySlot, slotCounts, lemmaTokensByLine, lemmaAtStarts, lemmaCounts, formatSurveyHash, parseSurveyHash, wordsByLemma, formsOfWords } from '../src/meter-survey.js';

const line = (slots, tokens) => ({ slots, tokens });
const L1 = { pk: 'k1', line: line(['1.1', '1.2', '2.1', '2.2'], [{ text: 'α', start: 0, end: 1, first: 0 }, { text: 'βγ', start: 2, end: 4, first: 2 }]) };
const L2 = { pk: 'k2', line: line(['1.1', '1.2', '2.1', '2.2'], [{ text: 'δ', start: 0, end: 1, first: 0 }, { text: 'ε', start: 2, end: 3, first: 1 }]) };

test('compareSlots orders by foot then syllable', () => {
  assert.deepEqual(['2.1', '1.3', '10.1'.replace('10', '6'), '1.1'].sort(compareSlots), ['1.1', '1.3', '2.1', '6.1']);
});

test('wordsBySlot and slotCounts', () => {
  const m = wordsBySlot([L1, L2]);
  assert.deepEqual(slotCounts(m), [{ slot: '1.1', count: 2 }, { slot: '1.2', count: 1 }, { slot: '2.1', count: 1 }]);
  assert.deepEqual(m.get('1.1').map(w => w.pk), ['k1', 'k2']);
  assert.deepEqual(slotCounts(wordsBySlot([])), []);
});

test('lemmaTokensByLine and lemmaAtStarts', () => {
  const A = 'urn:cts:greekLit:tlg0012.tlg001.msA.normalized-tokens:';
  const d = parseLemmata([`Μῆνιν|${A}1.1.t1|lexical|μῆνις|n`, `ἄειδε|${A}1.1.t2|lexical|ἀείδω|v`, `θεά|${A}1.1.t3|lexical|θεά|n`].join('\n'));
  const by = lemmaTokensByLine(d, iliadVersionIndexes(d, 'urn:cts:greekLit:tlg0012.tlg001.msA:'));
  const key = 'urn:cts:greekLit:tlg0012.tlg001.msA:1.1';
  assert.equal(by.get(key).length, 3);
  const at = lemmaAtStarts('Μῆνιν ἄειδε θεά', by.get(key));
  assert.deepEqual([...at].sort((a, b) => a[0] - b[0]), [[0, 'μῆνις'], [6, 'ἀείδω'], [12, 'θεά']]);
});

test('lemmaCounts', () => {
  const r = lemmaCounts(['β', 'α', 'β', undefined, 'γ', 'α', 'β']);
  assert.deepEqual(r.rows, [{ lemma: 'β', count: 3 }, { lemma: 'α', count: 2 }, { lemma: 'γ', count: 1 }]);
  assert.equal(r.unlemmatized, 1);
});

test('hash round trip', () => {
  assert.deepEqual(parseSurveyHash(formatSurveyHash({ ms: 'urn:cts:x:y:', slot: '3.2' })), { ms: 'urn:cts:x:y:', slot: '3.2', lemma: '', passage: '' });
  assert.deepEqual(parseSurveyHash('#m=a&s=zz'), { ms: 'a', slot: '', lemma: '', passage: '' });
});

test('hash with a lemma and a passage', () => {
  const w = { ms: 'urn:cts:x:y:', slot: '3.2', lemma: 'ἄναξ', passage: 'urn:cts:x:y:1.7' };
  assert.deepEqual(parseSurveyHash(formatSurveyHash(w)), w);
  assert.deepEqual(parseSurveyHash('#m=a&l=b&p=c'), { ms: 'a', slot: '', lemma: '', passage: '' });
});

test('wordsByLemma and formsOfWords', () => {
  const ws = ['ἄναξ', 'ἄνακτα', 'ἄναξ', 'x'].map((text, i) => ({ pk: `k${i}`, text, start: 0, end: 1 }));
  const m = wordsByLemma(ws, ['ἄναξ', 'ἄναξ', 'ἄναξ', undefined]);
  assert.deepEqual([...m.keys()], ['ἄναξ']);
  assert.deepEqual(formsOfWords(m.get('ἄναξ')).map(f => [f.form, f.words.length]), [['ἄναξ', 2], ['ἄνακτα', 1]]);
});
