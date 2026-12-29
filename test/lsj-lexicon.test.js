import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { stripLength, lemmaOfKey, parseLexicon, searchLexicon, articleHtml, bySeq, LEXICON_URL } from '../src/lsj-lexicon.js';

test('lemmaOfKey: hyphens inside a headword and digits go; a final hyphen stays', () => {
  assert.equal(lemmaOfKey('ἀ-'), 'ἀ-');
  assert.equal(lemmaOfKey('ἀασι-φόρος'), 'ἀασιφόρος');
  assert.equal(lemmaOfKey('ἀλητός2'), 'ἀλητός');
  assert.equal(lemmaOfKey('ἀν-ἀ-'), 'ἀνἀ-');
  assert.equal(lemmaOfKey('ἄν3'), 'ἄν');
  assert.equal(lemmaOfKey('  λόγος '), 'λόγος');
});

test('stripLength: macra and brevia go, other marks stay, in precomposed and combining form', () => {
  assert.equal(stripLength('ἀᾱγής'), 'ἀαγής');
  assert.equal(stripLength('ἄᾰτος'), 'ἄατος');
  assert.equal(stripLength('χρῡσέῳ'), 'χρυσέῳ');
  assert.equal(stripLength('ἰ\u0304ός'), 'ἰός', 'a combining macron after a letter with its breathing');
  assert.equal(stripLength('α\u0304\u0301'), 'α\u0301');
  assert.equal(stripLength('Ἀθηνᾶ'), 'Ἀθηνᾶ', 'the circumflex is not a mark of length');
  assert.equal(lemmaOfKey('ἀᾱγής'), 'ἀαγής');
});

const FILE = `seq|urn|key|entry
3|urn:x:3|ἀν-|**ἀν-**, prefix
1|urn:x:1|ἀνά|**ἀνά**, up
2|urn:x:2|ἀνάστασις|**ἀνάστασις**, a *standing* up: a | b
10|urn:x:10|ἄν2|**ἄν**, a particle
4|urn:x:4|ἄν1|**ἄν**, if
5|urn:x:5|βαναυσία|**βαναυσία**, trade
`;

test('parseLexicon: the fields, the lemma, and a | in the article', () => {
  const list = parseLexicon(FILE);
  assert.equal(list.length, 6);
  assert.deepEqual(list.map(e => e.lemma), ['ἀν-', 'ἀνά', 'ἀνάστασις', 'ἄν', 'ἄν', 'βαναυσία']);
  assert.equal(list[2].entry, '**ἀνάστασις**, a *standing* up: a | b');
  assert.equal(list[0].folded, 'αν');
  assert.equal(list[3].seq, 10);
  assert.throws(() => parseLexicon('seq|urn|label|text\n1|a|b|c'), /seq\|urn\|key\|entry/);
});

test('searchLexicon: ignoring case and diacritics, in the Blackwell order, with the same lemma by sequence number', () => {
  const list = parseLexicon(FILE);
  assert.deepEqual(searchLexicon(list, 'ΑΝ').map(e => e.urn), ['urn:x:3', 'urn:x:4', 'urn:x:10', 'urn:x:1', 'urn:x:2', 'urn:x:5']);
  assert.deepEqual(searchLexicon(list, 'ἄν').map(e => e.seq).slice(0, 3), [3, 4, 10], 'ἀν-, then ἄν1 and ἄν2 by sequence: the exact matches, ahead of the longer lemmata');
  assert.deepEqual(searchLexicon(list, 'ανασ').map(e => e.urn), ['urn:x:2']);
  assert.deepEqual(searchLexicon(list, 'ναυσ').map(e => e.urn), ['urn:x:5'], 'a match inside the lemma');
  assert.deepEqual(searchLexicon(list, 'ζζζ'), []);
  assert.deepEqual(searchLexicon(list, '  '), []);
  assert.deepEqual(searchLexicon(list, '1'), [], 'a query with no letters');
});

test('bySeq: numbers in order, then anything else', () => {
  const e = s => ({ seq: s === '' || isNaN(Number(s)) ? NaN : Number(s), seqText: s });
  assert.deepEqual(['10', '2', 'x', '1'].map(e).sort(bySeq).map(x => x.seqText), ['1', '2', '10', 'x']);
});

test('articleHtml: code spans, bold and italic; HTML is shown as written', () => {
  assert.equal(articleHtml('**α**, `.I` a *b* c'), '<strong>α</strong>, <code>.I</code> a <em>b</em> c');
  assert.equal(articleHtml('<b>x</b> & "y"'), '&lt;b&gt;x&lt;/b&gt; &amp; &quot;y&quot;');
  assert.equal(articleHtml('`**not bold**` **bold**'), '<code>**not bold**</code> <strong>bold</strong>');
  assert.equal(LEXICON_URL, 'https://shot.holycross.edu/lexica/lsj-articles.cex');
});

const REAL = new URL('../scratch/lsj-articles.cex', import.meta.url);
test('real lexicon: every article has a lemma without digits, inner hyphens and marks of length', { skip: !existsSync(REAL) }, () => {
  const list = parseLexicon(readFileSync(REAL, 'utf8'));
  assert.ok(list.length > 100000);
  for (const e of list) {
    assert.ok(!/\p{N}/u.test(e.lemma), e.key);
    assert.ok(!/-./.test(e.lemma), e.key);
    assert.ok(!/[\u0304\u0306ᾱᾰῑῐῡῠ]/u.test(e.lemma.normalize('NFD')), e.key);
  }
  const by = key => list.find(e => e.key === key);
  assert.equal(by('ἀασι-φόρος').lemma, 'ἀασιφόρος');
  assert.equal(by('ἀ-').lemma, 'ἀ-');
  assert.equal(by('ἀᾱγής').lemma, 'ἀαγής');
  const hits = searchLexicon(list, 'ἀαγης');
  assert.ok(hits.length >= 1 && hits[0].folded === 'ααγησ');
});

import { attestedEntries } from '../src/lsj-lexicon.js';
import { readLemmaSet } from '../src/lemmata.js';
import { fold as foldL } from '../src/stringsearch.js';
import { existsSync as ex2, readFileSync as rf2, createReadStream as crs } from 'node:fs';
import { Readable as Rd } from 'node:stream';
import { test as t2 } from 'node:test';
import assert2 from 'node:assert/strict';

t2('readLemmaSet keeps folded lexical lemmata only', async () => {
  const text = 'token|passage|type|lemma|pos\nμῆνιν|urn:a:1|lexical|μῆνις|n\nΑ|urn:a:2|lexical|μῆνις|n\nx|urn:a:3|numeric|12|n\nτε|urn:a:4|lexical|Ἀχιλλεύς|n\n';
  const r = await readLemmaSet(Rd.toWeb(Rd.from([Buffer.from(text)])));
  assert2.deepEqual([...r.folded].sort(), [foldL('Ἀχιλλεύς'), foldL('μῆνις')].sort());
  assert2.equal(r.lexical, 3);
});

t2('attestedEntries compares folded lemmata', () => {
  const es = [{ folded: 'μηνισ' }, { folded: 'αβγ' }, { folded: '' }];
  assert2.deepEqual(attestedEntries(es, new Set(['μηνισ', ''])), [es[0]]);
});

t2('real data: attested lemmata are fewer than all', { skip: !ex2('scratch/lemmata-current.cex') || !ex2('scratch/lsj-articles.cex') }, async () => {
  const set = await readLemmaSet(Rd.toWeb(crs('scratch/lemmata-current.cex')));
  const all = parseLexicon(rf2('scratch/lsj-articles.cex', 'utf8'));
  const kept = attestedEntries(all, set.folded);
  assert2.ok(kept.length > 1000 && kept.length < all.length);
  assert2.ok(kept.some(e => e.folded === foldL('μῆνις')));
  assert2.ok(kept.some(e => e.folded === foldL('λόγος')));
  console.log('kept', kept.length, 'of', all.length);
});
