import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { parseLemmata } from '../src/lemmata.js';
import { parseLexicon } from '../src/lsj-lexicon.js';
import { lexiconLemmata, missingLemmata, orderBy, formOccurrences, versionsInScope } from '../src/lemmatization-check.js';

const TOKENS = [
  'token|passage|type|lemma|pos',
  'μῆνιν|urn:cts:greekLit:tlg0012.tlg001.msA.normalized-tokens:1.1.t1|lexical|μῆνις|NOUN',
  'οὐδ|urn:cts:greekLit:tlg0012.tlg001.msA.normalized-tokens:1.2.t3|lexical|οὐδ|ADV',
  'οὐδ|urn:cts:greekLit:tlg0012.tlg001.msA.normalized-tokens:1.3.t1|lexical|οὐδ|ADV',
  'οὐδ᾽|urn:cts:greekLit:tlg0012.tlg001.msA.normalized-tokens:1.3.t4|lexical|οὐδ|ADV',
  'Ζηνόδοτος|urn:cts:greekLit:tlg5026.msA.hmt.normalized-tokens:1.1.comment.t2|lexical|ζηνόδοτος|NOUN',
  'Ζηνοδότου|urn:cts:greekLit:tlg5026.msA.hmt.normalized-tokens:1.2.comment.t2|lexical|ζηνόδοτος|NOUN',
  'Ζηνοδότου|urn:cts:greekLit:tlg5026.msA.hmt.normalized-tokens:1.2.comment.t9|lexical|ζηνόδοτος|NOUN',
  ',|urn:cts:greekLit:tlg0012.tlg001.msA.normalized-tokens:1.1.t2|punctuation|,|PUNCT',
].join('\n');
const LEX = 'seq|urn|key|entry\n1|urn:x:1|μῆνις|**μῆνις**\n2|urn:x:2|ἄλλος|x\n';

test('missing lemmata: those with no LSJ article, ignoring case and diacritics', () => {
  const d = parseLemmata(TOKENS);
  const lex = lexiconLemmata(parseLexicon(LEX));
  const m = missingLemmata(d, lex, 'all');
  assert.deepEqual(m.map(x => x.lemma), ['ζηνόδοτος', 'οὐδ']);
  const z = m[0];
  assert.equal(z.tokens, 3);
  assert.equal(z.passages, 2);
  assert.deepEqual(z.forms.map(f => [f.form, f.tokens.length, f.passages]), [['Ζηνόδοτος', 1, 1], ['Ζηνοδότου', 2, 1]]);
});

test('Iliad only counts the Iliad tokens; the forms and passages are of those tokens', () => {
  const d = parseLemmata(TOKENS);
  const lex = lexiconLemmata(parseLexicon(LEX));
  assert.deepEqual(versionsInScope(d, 'iliad').filter(Boolean).length, 1);
  const m = missingLemmata(d, lex, 'iliad');
  assert.deepEqual(m.map(x => x.lemma), ['οὐδ']);
  assert.equal(m[0].tokens, 3);
  assert.equal(m[0].passages, 2);
  assert.deepEqual(m[0].forms.map(f => [f.form, f.passages]), [['οὐδ', 2], ['οὐδ᾽', 1]]);
});

test('orderBy: alphabetical, or by passages (most first)', () => {
  const items = [{ folded: 'β', passages: 1, lemma: 'β' }, { folded: 'α', passages: 1, lemma: 'α' }, { folded: 'γ', passages: 5, lemma: 'γ' }];
  assert.deepEqual(orderBy(items, 'alpha').map(x => x.lemma), ['α', 'β', 'γ']);
  assert.deepEqual(orderBy(items, 'count').map(x => x.lemma), ['γ', 'α', 'β']);
});

test('formOccurrences gives the passage and token of each token of a form', () => {
  const d = parseLemmata(TOKENS);
  const m = missingLemmata(d, lexiconLemmata(parseLexicon(LEX)), 'all').find(x => x.lemma === 'οὐδ');
  const f = m.forms.find(x => x.form === 'οὐδ');
  const occ = formOccurrences(d, m, f);
  assert.deepEqual(occ.map(o => [o.passageUrn, o.n]), [
    ['urn:cts:greekLit:tlg0012.tlg001.msA.normalized:1.2', 3], ['urn:cts:greekLit:tlg0012.tlg001.msA.normalized:1.3', 1]]);
});

test('real data: Iliad-only missing lemmata are a subset of all', { skip: !existsSync('scratch/lemmata-current.cex') || !existsSync('scratch/lsj-articles.cex') }, () => {
  const d = parseLemmata(readFileSync('scratch/lemmata-current.cex', 'utf8'));
  const lex = lexiconLemmata(parseLexicon(readFileSync('scratch/lsj-articles.cex', 'utf8')));
  const all = missingLemmata(d, lex, 'all'), il = missingLemmata(d, lex, 'iliad');
  assert.ok(il.length > 0 && il.length < all.length);
  const names = new Set(all.map(x => x.lemma));
  assert.ok(il.every(x => names.has(x.lemma)));
  assert.ok(!all.some(x => x.lemma === 'μῆνις'));
});
