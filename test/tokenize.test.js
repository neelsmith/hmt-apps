import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { tokenizePassage, tokenizeEdition, tokenizeAll, tokenTextUrn, tokenCtsData, alphaSuffix, isLexicalChar, LEXICAL_EXTRA } from '../src/tokenize.js';
import { parseRelease } from '../src/hmt-release.js';
import { buildTextIndex } from '../src/text-index.js';

const ids = text => tokenizePassage(text).map(t => `${t.id}=${t.text}`);

test('lexical tokens are t1, t2, ... and white space separates them', () => {
  assert.deepEqual(ids('μῆνιν ἄειδε  θεὰ\u2002Πηληϊάδεω\u00A0Ἀχιλῆος'),
    ['t1=μῆνιν', 't2=ἄειδε', 't3=θεὰ', 't4=Πηληϊάδεω', 't5=Ἀχιλῆος']);
  assert.deepEqual(tokenizePassage('  '), []);
  assert.deepEqual(tokenizePassage(''), []);
});

test('punctuation takes the id of the preceding lexical token with letters', () => {
  assert.deepEqual(ids('ἄνδρα μοι ἔννεπε, Μοῦσα, πολύτροπον'),
    ['t1=ἄνδρα', 't2=μοι', 't3=ἔννεπε', 't3a=,', 't4=Μοῦσα', 't4a=,', 't5=πολύτροπον']);
  const t = tokenizePassage('ἔννεπε, Μοῦσα');
  assert.deepEqual(t.map(x => x.type), ['lexical', 'punctuation', 'lexical']);
});

test('each punctuation character is a token; a run of them is t3a, t3b, ...; punctuation touching a word is split off', () => {
  assert.deepEqual(ids('α ,; β'), ['t1=α', 't1a=,', 't1b=;', 't2=β']);
  assert.deepEqual(ids('ὅ,τι'), ['t1=ὅ', 't1a=,', 't2=τι']);
  assert.deepEqual(ids('α ,; β'), ['t1=α', 't1a=,', 't1b=;', 't2=β']);
});

test('punctuation before the first lexical token is t0a, t0b, ...', () => {
  assert.deepEqual(ids('‘α’'), ['t0a=‘', 't1=α', 't1a=’']);
  assert.deepEqual(ids(':: α'), ['t0a=:', 't0b=:', 't1=α']);
  assert.deepEqual(ids('.'), ['t0a=.']);
});

test('plus, underscore, circumflex, the omission bracket and the apostrophe belong to the lexical token', () => {
  assert.equal(LEXICAL_EXTRA.length, 5);
  for (const c of '+_^\u2E0C\'') assert.ok(isLexicalChar(c), c);
  assert.deepEqual(ids('δ\' ἄρ\' ὁ,δ\'ἄρα'), ['t1=δ\'', 't2=ἄρ\'', 't3=ὁ', 't3a=,', 't4=δ\'ἄρα']);
  assert.deepEqual(ids('ἄ_νδρα τ^ε ται+ ⸌λόγος'), ['t1=ἄ_νδρα', 't2=τ^ε', 't3=ται+', 't4=⸌λόγος']);
  assert.deepEqual(ids('+ ^'), ['t1=+', 't2=^']);                       // a token made only of such characters is still lexical
  assert.ok(!isLexicalChar(','));
  assert.ok(!isLexicalChar('\u2051'));
});

test('tokens know where they are in the passage', () => {
  const s = 'ὅ,τι  𐅀α';
  for (const t of tokenizePassage(s)) assert.equal(s.slice(t.start, t.end), t.text);
  assert.deepEqual(tokenizePassage('α β').map(t => [t.start, t.end]), [[0, 1], [2, 3]]);
});

test('letters are named by a bijective base 26 sequence', () => {
  assert.deepEqual([1, 2, 26, 27, 28, 52, 53, 702, 703].map(alphaSuffix), ['a', 'b', 'z', 'aa', 'ab', 'az', 'ba', 'zz', 'aaa']);
  const t = tokenizePassage('α' + ','.repeat(28));
  assert.equal(t[26].id, 't1z');
  assert.equal(t[27].id, 't1aa');
  assert.equal(t[28].id, 't1ab');
});

test('the tokens of a passage, in order and without white space, give back the passage', () => {
  const s = 'ὃς μάλα πολλὰ ‡ πλάγχθη, ἐπεὶ Τροίης ἱερὸν πτολίεθρον ἔπερσεν⁑';
  assert.equal(tokenizePassage(s).map(t => t.text).join(''), s.replace(/\s/g, ''));
});

test('token text URNs: the exemplar gets -tokens', () => {
  assert.equal(tokenTextUrn('urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:'), 'urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic-tokens:');
  assert.equal(tokenTextUrn('urn:cts:greekLit:tlg5026.msA.hmt.normalized:'), 'urn:cts:greekLit:tlg5026.msA.hmt.normalized-tokens:');
  assert.equal(tokenTextUrn('urn:cts:greekLit:tlg0012.tlg001.msA:'), null);
  assert.equal(tokenTextUrn('urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic-tokens:'), null);
});

const CEX = `#!cexversion
3.0

#!ctsdata
urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:1.1|μῆνιν ἄ_ειδε θεά,
urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:1.title|Ἰλιάς
urn:cts:greekLit:tlg0012.tlg001.msA.normalized:1.1|μῆνιν ἄειδε θεά,
urn:cts:greekLit:tlg0012.tlg001.msA.normalized:1.title|Ἰλιάς
urn:cts:greekLit:tlg5026.msA.hmt.normalized:1.28.lemma|ὅτι
urn:cts:greekLit:tlg5026.msA.hmt.normalized:1.28.comment|τοῦτο· ἄλλο
urn:cts:greekLit:tlg0012.tlg001.msA:1.1|not an edition
`;

test('an edition is tokenized to a text cited to the token', () => {
  const index = buildTextIndex(parseRelease(CEX));
  const all = tokenizeAll(index);
  assert.deepEqual([...all.keys()].sort(), [
    'urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic-tokens:',
    'urn:cts:greekLit:tlg0012.tlg001.msA.normalized-tokens:',
    'urn:cts:greekLit:tlg5026.msA.hmt.normalized-tokens:',
  ]);
  const dip = /** @type {any} */ (all.get('urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic-tokens:'));
  assert.deepEqual(dip.refs, ['1.1.t1', '1.1.t2', '1.1.t3', '1.1.t3a', '1.title.t1']);
  assert.deepEqual(dip.texts, ['μῆνιν', 'ἄ_ειδε', 'θεά', ',', 'Ἰλιάς']);
  assert.deepEqual(dip.types, ['lexical', 'lexical', 'lexical', 'punctuation', 'lexical']);
  assert.deepEqual(dip.passages, ['1.1', '1.1', '1.1', '1.1', '1.title']);
  assert.equal(dip.pos.get('1.1.t3a'), 3);
  const norm = /** @type {any} */ (all.get('urn:cts:greekLit:tlg0012.tlg001.msA.normalized-tokens:'));
  assert.equal(norm.texts[1], 'ἄειδε');
  const sch = /** @type {any} */ (all.get('urn:cts:greekLit:tlg5026.msA.hmt.normalized-tokens:'));
  assert.deepEqual(sch.refs, ['1.28.lemma.t1', '1.28.comment.t1', '1.28.comment.t1a', '1.28.comment.t2']);
  assert.deepEqual(tokenCtsData(dip).slice(0, 4), [
    'urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic-tokens:1.1.t1|μῆνιν',
    'urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic-tokens:1.1.t2|ἄ_ειδε',
    'urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic-tokens:1.1.t3|θεά',
    'urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic-tokens:1.1.t3a|,',
  ]);
  assert.equal(tokenizeEdition(/** @type {any} */ (index.get('urn:cts:greekLit:tlg0012.tlg001.msA:'))), null);
});

test('a diplomatic text is tokenized as the release has it, whatever the reader chose about the marks', () => {
  const index = buildTextIndex(parseRelease(CEX));
  const d = /** @type {any} */ (index.get('urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:'));
  d.texts[0] = d.texts[0].replace(/_/g, '');           // what hiding the marks does, in place
  const t = /** @type {any} */ (tokenizeEdition(d));
  assert.equal(t.texts[1], 'ἄ_ειδε');
});

const REAL = new URL('../scratch/hmt-current.cex', import.meta.url);
test('real release: the first token of Iliad 1.1; every edition gives back its text', { skip: !existsSync(REAL) }, () => {
  const index = buildTextIndex(parseRelease(readFileSync(REAL, 'utf8')));
  const all = tokenizeAll(index);
  const dip = /** @type {any} */ (all.get('urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic-tokens:'));
  assert.equal(dip.refs[dip.pos.get('1.1.t1')], '1.1.t1');
  assert.ok(dip.texts[dip.pos.get('1.1.t1')].length > 0);
  assert.ok(all.size >= 2);
  for (const t of all.values()) {
    const src = /** @type {any} */ (index.get(t.urn.replace('-tokens', '')));
    const text = src.raw ?? src.texts;
    // the tokens of each passage, joined, are the passage without white space and backticks
    const joined = new Map();
    t.passages.forEach((p, i) => joined.set(p, (joined.get(p) ?? '') + t.texts[i]));
    src.refs.forEach((ref, i) => assert.equal(joined.get(ref) ?? '', text[i].replace(/[\s\p{Z}`]/gu, ''), `${t.urn}${ref}`));
    assert.equal(new Set(t.refs).size, t.refs.length, `${t.urn}: token references are unique`);
  }
});

test('the backtick is in no token: it separates tokens, takes no identifier and is not counted', () => {
  const t = tokenizePassage('ἀντι τοῦ `ἔξω` ἐπιρρήματος, `ἀγαγόντες`');
  assert.deepEqual(t.map(x => [x.id, x.type, x.text]), [
    ['t1', 'lexical', 'ἀντι'], ['t2', 'lexical', 'τοῦ'], ['t3', 'lexical', 'ἔξω'], ['t4', 'lexical', 'ἐπιρρήματος'], ['t4a', 'punctuation', ','], ['t5', 'lexical', 'ἀγαγόντες']]);
  for (const x of t) assert.equal('ἀντι τοῦ `ἔξω` ἐπιρρήματος, `ἀγαγόντες`'.slice(x.start, x.end), x.text);
  assert.deepEqual(tokenizePassage('οὐδ`ἢν').map(x => x.text), ['οὐδ', 'ἢν']);
});
