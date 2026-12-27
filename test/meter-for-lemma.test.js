import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLemmata } from '../src/lemmata.js';
import { iliadVersionIndexes, tokensInVersions, formsOfTokens, formatMeterLemmaHash, parseMeterLemmaHash } from '../src/meter-for-lemma.js';

const A = 'urn:cts:greekLit:tlg0012.tlg001.msA.normalized-tokens:';
const B = 'urn:cts:greekLit:tlg0012.tlg001.msB.normalized-tokens:';
const S = 'urn:cts:greekLit:tlg5026.msA.hmt.normalized-tokens:';
const d = parseLemmata([
  `μῆνιν|${A}1.1.t1|lexical|μῆνις|n`,
  `μῆνιν|${B}1.1.t1|lexical|μῆνις|n`,
  `μήνιδος|${A}1.488.t2|lexical|μῆνις|n`,
  `μῆνιν|${A}2.769.t3|lexical|μῆνις|n`,
  `μῆνιν|${S}1.1.comment.t4|lexical|μῆνις|n`,
].join('\n'));

test('iliadVersionIndexes picks the Iliad of one manuscript', () => {
  const ix = iliadVersionIndexes(d, 'urn:cts:greekLit:tlg0012.tlg001.msA:');
  assert.equal(ix.size, 1);
  assert.equal(iliadVersionIndexes(d, 'urn:cts:greekLit:tlg0012.tlg001.msC:').size, 0);
});

test('tokensInVersions and formsOfTokens', () => {
  const e = d.lemmas.get('μῆνις');
  const idx = tokensInVersions(e, iliadVersionIndexes(d, 'urn:cts:greekLit:tlg0012.tlg001.msA:'));
  assert.equal(idx.length, 3);
  const forms = formsOfTokens(e, idx);
  assert.deepEqual(forms.map(f => [f.form, f.indexes.length]), [['μῆνιν', 2], ['μήνιδος', 1]]);
  assert.deepEqual(formsOfTokens(e, []), []);
});

test('hash round trip', () => {
  const w = { q: 'μηνις', lemma: 'μῆνις', form: 'μῆνιν', token: `${A}1.1.t1`, ms: 'urn:cts:greekLit:tlg0012.tlg001.msA:' };
  assert.deepEqual(parseMeterLemmaHash(formatMeterLemmaHash(w)), w);
  assert.equal(parseMeterLemmaHash('#x=1'), null);
  assert.equal(formatMeterLemmaHash({ q: 'ab' }), '#q=ab');
});
