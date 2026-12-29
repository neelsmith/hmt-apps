import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { wordsOf, checkWord, checkTexts, orderWords } from '../src/orthography.js';
import { parseRelease } from '../src/hmt-release.js';
import { buildTextIndex } from '../src/text-index.js';

test('wordsOf: spaces separate words; trailing punctuation is not part of the word, an elision mark is', () => {
  const t = 'Δαναῶν. οὐδ᾽ ἢν , ὁ 12';
  assert.deepEqual(wordsOf(t).map(w => w.word), ['Δαναῶν', 'οὐδ᾽', 'ἢν', 'ὁ', '12']);
  for (const w of wordsOf(t)) assert.equal(t.slice(w.start, w.end), w.word);
});

test('wordsOf: backticks mark quoted text and are not part of the words', () => {
  const t = 'ἀντι τοῦ `ἔξω` ἐπιρρήματος κέηται τὸ δὲ `ἀγαγόντες` `ϊ` ``';
  assert.deepEqual(wordsOf(t).map(w => w.word), ['ἀντι', 'τοῦ', 'ἔξω', 'ἐπιρρήματος', 'κέηται', 'τὸ', 'δὲ', 'ἀγαγόντες', 'ϊ']);
  for (const w of wordsOf(t)) assert.equal(t.slice(w.start, w.end), w.word);
});

test('checkWord: vowel without a breathing', () => {
  for (const ok of ['ἀεί', 'ἅμα', 'αὐτός', 'εἰ', 'οὐ', 'Ἀχιλλεύς', 'ὁ', 'ᾠδή', 'ἄνδρα', 'βουλή', 'λόγος']) assert.deepEqual(checkWord(ok), [], ok);
  for (const bad of ['ανδρα', 'ἐπι'.replace('ἐ', 'ε'), 'ῆ', 'ὰρ', 'υἱός'.replace('ἱ', 'ι'), 'Αρισταρχος', 'αυτός']) assert.deepEqual(checkWord(bad), ['breathing'], bad);
});

test('checkWord: not a letter at the start', () => {
  for (const bad of ['12', '(ἀνήρ', '·λόγος']) assert.deepEqual(checkWord(bad), ['nonalpha'], bad);
  assert.deepEqual(checkWord('ρ'), []);
});

const REL = [
  '#!ctsdata',
  'urn:cts:greekLit:tlg0012.tlg001.msA.normalized:1.1|μῆνιν ἄειδε θεὰ οὐδ ανδρα',
  'urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:1.1|ανδρα',
  'urn:cts:greekLit:tlg5026.msA.hmt.normalized:1.2.comment|δια τοῦ `η` ανδρα ανδρα. 12',
].join('\n');

test('checkTexts: only the normalized texts, groups with counts, passages and places', () => {
  const r = checkTexts(buildTextIndex(parseRelease(REL)));
  assert.equal(r.texts, 2);
  assert.equal(r.passages, 2);
  const [g] = r.checks.breathing.filter(x => x.word === 'ανδρα');
  assert.equal(g.count, 3);
  assert.equal(g.passages, 2);
  assert.ok(g.occurrences.every(o => o.text.endsWith('normalized:')));
  assert.deepEqual(r.checks.nonalpha.map(x => x.word), ['12']);
  assert.ok(r.checks.breathing.some(x => x.word === 'η'));
  assert.equal(r.checks.breathing.some(x => x.word === 'οὐδ'), false);
  const o = g.occurrences[0];
  assert.equal(buildTextIndex(parseRelease(REL)).get(o.text).texts[o.i].slice(o.start, o.end), 'ανδρα');
});

test('orderWords: alphabetical or by count', () => {
  const l = [{ word: 'β', folded: 'β', count: 1 }, { word: 'α', folded: 'α', count: 1 }, { word: 'γ', folded: 'γ', count: 9 }];
  assert.deepEqual(orderWords(l, 'alpha').map(x => x.word), ['α', 'β', 'γ']);
  assert.deepEqual(orderWords(l, 'count').map(x => x.word), ['γ', 'α', 'β']);
});

test('real release: both checks find something, and the places are right', { skip: !existsSync('scratch/hmt-2026o.cex') }, () => {
  const idx = buildTextIndex(parseRelease(readFileSync('scratch/hmt-2026o.cex', 'utf8')));
  const r = checkTexts(idx);
  assert.ok(r.checks.breathing.length > 0 && r.checks.nonalpha.length > 0);
  for (const g of [...r.checks.breathing.slice(0, 50), ...r.checks.nonalpha.slice(0, 50)]) for (const o of g.occurrences.slice(0, 3)) assert.equal(idx.get(o.text).texts[o.i].slice(o.start, o.end), g.word);
});
