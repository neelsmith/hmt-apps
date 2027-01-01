import { test } from 'node:test';
import assert from 'node:assert/strict';
import { markedKey, parseMarkedKeys, buildLengthIndex, lengthHint } from '../src/lsj-length.js';
import { LEXICON_HEADER as LSJ_HEADER } from '../src/lsj-lexicon.js';
import { scanWithLsj } from '../src/hexameter-lsj.js';
import { Hexameter, scanLineDisplay } from '../src/hexameter.js';

const idx = (...keys) => buildLengthIndex(keys.map(markedKey));

test('markedKey: macra and brevia on α, ι, υ, as precomposed or combining characters', () => {
  const a = markedKey('ἀᾱγής');
  assert.equal(a.folded, 'ααγησ');
  assert.deepEqual([...a.marks], [[1, '+']]);
  assert.deepEqual([...markedKey('ἄᾰτος').marks], [[1, '-']]);
  assert.deepEqual([...markedKey('ἰ\u0304ός').marks], [[0, '+']], 'combining macron after a breathing');
  assert.deepEqual([...markedKey('χρῡσέος').marks], [[2, '+']]);
  assert.deepEqual([...markedKey('ἀᾰ-νῡ́μφευτος').marks], [[1, '-'], [3, '+']], 'hyphens are not letters');
  assert.equal(markedKey('ἀᾰ-νῡ́μφευτος').folded, 'αανυμφευτοσ', 'folded has no hyphens or diacritics');
  assert.equal(markedKey('ἄν2').folded, 'αν', 'digits of homographs are dropped');
  assert.equal(markedKey('ἀγαθός, ή, όν').folded, 'αγαθοσ', 'the first word only');
  assert.equal(markedKey('μῆνις').marks.size, 0, 'a circumflex is not a mark of length');
  assert.equal(markedKey('ἥρως\u0304').marks.size, 0, 'only α, ι, υ count');
});

test('parseMarkedKeys: only the headwords that mark a length; the header is checked', () => {
  const text = [LSJ_HEADER, '1|urn:a|ἀᾱγής|article one | with a bar', '2|urn:b|μῆνις|no marks', '3|urn:c|ἄᾰτος|x', '', '// comment', 'bad line'].join('\n');
  assert.deepEqual(parseMarkedKeys(text).map(k => k.key), ['ἀᾱγής', 'ἄᾰτος']);
  assert.throws(() => parseMarkedKeys('key|entry\n1|2'), /first line/);
});

test('lengthHint: the headword itself, or its stem', () => {
  const i = idx('ἀδάκρῠτος', 'λῡ́ω', 'ἄνᾰξ');
  assert.deepEqual(lengthHint(i, 'αδακρυτος', 5), { sign: '-', key: 'ἀδάκρῠτος' });
  assert.equal(lengthHint(i, 'αδακρυτος', 2), null, 'a vowel the key does not mark');
  // an inflected form shares the stem up to the vowel
  assert.equal(lengthHint(i, 'αδακρυτων', 5)?.sign, '-');
  assert.equal(lengthHint(i, 'αδακρυτον', 5)?.sign, '-');
  // the vowel of an ending is not taken from a headword unless the word is the headword
  assert.equal(lengthHint(i, 'ανακτα', 2), null, 'ἄνᾰξ: the α of the ending (ανακτ-) is not taken');
  assert.deepEqual(lengthHint(i, 'αναξ', 2), { sign: '-', key: 'ἄνᾰξ' });
  // a headword that only begins like the word is not enough (λυω / λυγιζω)
  assert.equal(lengthHint(idx('λῡ́ω'), 'λυγιζω', 1), null);
  assert.equal(lengthHint(idx('λῡ́ω'), 'λυω', 1)?.sign, '+');
});

test('lengthHint: headwords that disagree give no hint; case, diacritics and final sigma do not matter', () => {
  assert.equal(lengthHint(idx('ἄνᾰξ', 'ἄνᾱξ'), 'αναξ', 2), null);
  assert.equal(lengthHint(idx('ἄνᾰξ', 'ἄνᾰξ'), 'αναξ', 2)?.sign, '-', 'two headwords that agree');
  assert.equal(lengthHint(idx('ἰ\u0304ός'), 'ιος', 0)?.sign, '+');
  assert.equal(lengthHint(idx('ἰ\u0304ός'), 'ιοσ', 0)?.sign, '+');
});

const LINE = 'αἴθ᾽ ὄφελες παρὰ νηυσὶν ἀδάκρυτος καὶ ἀπήμων';   // Iliad 1.415: two readings by the rules
const qs = r => r.readings.map(x => x.syllables.map(s => s.q).join(''));

test('Hexameter.sites: the vowels the rules leave open, with their word and place in it', () => {
  const s = Hexameter.sites('Μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος');
  assert.deepEqual(s.slice(0, 2).map(x => [x.word, x.offset, x.vowel]), [['μηνιν', 3, 'ι'], ['αειδε', 0, 'α']]);
  assert.ok(s.every(x => 'αιυ'.includes(x.vowel) && x.word[x.offset] === x.vowel));
});

test('analyse: hints settle an open vowel, and only an open one', () => {
  const sites = Hexameter.sites(LINE);
  const site = sites.find(x => x.word === 'αδακρυτος' && x.vowel === 'υ');
  const short = scanLineDisplay(LINE, { hints: { [site.cluster]: '-' } });
  const long = scanLineDisplay(LINE, { hints: { [site.cluster]: '+' } });
  assert.equal(short.readings.length, 1);
  assert.equal(long.readings.length, 1);
  assert.notDeepEqual(qs(short), qs(long));
  assert.equal(scanLineDisplay(LINE).readings.length, 2);
  // a hint for a vowel that is not open changes nothing
  assert.equal(scanLineDisplay(LINE, { hints: { 0: '+' } }).readings.length, 2);
});

test('scanWithLsj: a marked headword narrows two readings to one', () => {
  const plain = scanWithLsj(LINE, null);
  assert.equal(plain.before, 2);
  assert.equal(plain.readings.length, 2);
  const r = scanWithLsj(LINE, idx('ἀδάκρῠτος'));
  assert.equal(r.before, 2);
  assert.equal(r.readings.length, 1);
  assert.equal(r.status, 'ok');
  assert.deepEqual(r.used.map(u => [u.word, u.vowel, u.sign, u.key]), [['αδακρυτος', 'υ', '-', 'ἀδάκρῠτος']]);
  // the other length gives the other reading
  const l = scanWithLsj(LINE, idx('ἀδάκρῡτος'));
  assert.equal(l.readings.length, 1);
  assert.notDeepEqual(qs(l), qs(r));
  // the reading left is one of the two the rules gave
  assert.ok(qs(plain).includes(qs(r)[0]) && qs(plain).includes(qs(l)[0]));
});

test('scanWithLsj: a hint that would leave no reading is not used; a hint that says nothing new is not listed', () => {
  const L2 = 'εἰ δέ μιν αἰχμητὴν ἔθεσαν θεοὶ αἰὲν ἐόντες';           // Iliad 1.290
  const r = scanWithLsj(L2, idx('μῑ́ν'));
  assert.equal(r.readings.length, 2);
  assert.deepEqual(r.used, []);
  assert.deepEqual(r.skipped.map(u => [u.word, u.sign]), [['μιν', '+']]);
  const s = scanWithLsj(L2, idx('μῐ́ν'));
  assert.equal(s.readings.length, 2);
  assert.deepEqual([s.used, s.skipped], [[], []]);
});

test('scanWithLsj: a line with one reading, or with no scansion, is left alone', () => {
  const one = scanWithLsj('Μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος', idx('μῆνῐς', 'ἀχῑλλεύς'));
  assert.equal(one.before, 1);
  assert.equal(one.readings.length, 1);
  assert.deepEqual(one.used, []);
  const none = scanWithLsj('ἄλφα βῆτα', idx('ἄλφᾰ'));
  assert.equal(none.readings.length, 0);
  assert.equal(scanWithLsj('', null).status, 'blank');
});
