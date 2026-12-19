import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { syllableSlots, alignTokens, slotLabel, lineSlots, footBreaks } from '../src/metrical-slots.js';
import { tokenizePassage } from '../src/tokenize.js';
import { scanLineDisplay, hexameterRefs } from '../src/hexameter.js';
import { parseRelease } from '../src/hmt-release.js';
import { buildTextIndex } from '../src/text-index.js';

const line = t => scanLineDisplay(t).readings[0];

test('syllables get foot.syllable ids', () => {
  const r = line('Μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος');
  const slots = syllableSlots(r.syllables);
  assert.deepEqual(slots.map(s => s.id), ['1.1', '1.2', '1.3', '2.1', '2.2', '2.3', '3.1', '3.2', '4.1', '4.2', '4.3', '5.1', '5.2', '5.3', '6.1', '6.2']);
  assert.deepEqual(slots.map(s => s.q).slice(0, 4), ['-', 'u', 'u', '-']);
});

test('every token of Iliad 1.1 has its positions', () => {
  const text = 'Μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος';
  const l = /** @type {any} */ (lineSlots(text, line(text)));
  assert.deepEqual([...l.positions].map(([id, p]) => `${id} ${p.label}`),
    ['t1 1.1–1.2', 't2 1.3–2.2', 't3 2.3–3.1', 't4 3.2–5.1', 't5 5.2–6.2']);
});

test('a syllable shared by two words belongs to both; punctuation has no position', () => {
  const text = 'πολλὰς δ\' ἰφθίμους ψυχὰς, Ἄϊδι προΐαψεν';
  const l = /** @type {any} */ (lineSlots(text, line(text)));
  assert.equal(l.positions.get('t2').label, '2.1');            // δ' ἰφ
  assert.equal(l.positions.get('t3').label, '2.1–3.1');         // ἰφθίμους
  assert.ok(!l.positions.has('t4a'));
});

test('the quantity marks of a diplomatic text do not matter; a different text does not align', () => {
  const norm = 'Μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος';
  const r = line(norm);
  const dip = /** @type {any} */ (lineSlots('Μῆ_νιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλ^ῆος', r));
  assert.equal(dip.positions.get('t1').label, '1.1–1.2');
  assert.equal(lineSlots('Μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλλῆος', r), null);
  assert.equal(lineSlots('Μῆνιν ἄειδε θεὰ', r), null);
  assert.equal(alignTokens(tokenizePassage('α β'), [{ text: 'α' }]), null);
});

test('feet begin before a word or inside one', () => {
  const text = 'Μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος';
  const l = /** @type {any} */ (lineSlots(text, line(text)));
  assert.deepEqual([...l.breaks], [['t2', [1]], ['t3', [2]], ['t4', [2, 6]], ['t5', [3]]]);
  const bar = (tok) => { const at = l.breaks.get(tok.id) ?? []; let s = ''; let from = 0; for (const o of at) { s += tok.text.slice(from, o) + '|'; from = o; } return s + tok.text.slice(from); };
  assert.equal(l.tokens.map(bar).join(' '), 'Μῆνιν ἄ|ειδε θε|ὰ Πηλ|ηϊά|δεω Ἀχι|λῆος'.replace('Πηλ|ηϊά|δεω', 'Πη|ληϊά|δεω'));
  // a foot that begins with a word: before the word, after punctuation
  const t2 = 'ἣ μυρί\' Ἀχαιοῖς, ἄλγε\' ἔθηκε,';
  const l2 = lineSlots(t2, line('οὐλομένην, ' + t2));
  assert.equal(l2, null);                                        // not the text of that scansion
  // a syllable with the end of one word and the beginning of the next begins the foot before the first
  const t3 = 'πολλὰς δ\' ἰφθίμους ψυχὰς Ἄϊδι προΐαψεν';
  const l3 = /** @type {any} */ (lineSlots(t3, line(t3)));
  assert.equal(l3.positions.get('t2').label, '2.1');
  assert.deepEqual(l3.breaks.get('t2'), [0]);
  // the quantity marks are skipped
  const l4 = /** @type {any} */ (lineSlots('Μῆνιν ἄ_ειδε θεὰ Πηληϊάδεω Ἀχιλῆος', line(text)));
  assert.deepEqual(l4.breaks.get('t2'), [2]);                    // after ἄ and its mark
  assert.equal(footBreaks(tokenizePassage('α β'), [{ text: 'α', foot: false }]), null);
});

test('slotLabel: one syllable, a run, separate runs', () => {
  const slots = syllableSlots([{ foot: false, q: '-' }, { foot: false, q: 'u' }, { foot: true, q: '-' }, { foot: false, q: 'u' }]);
  assert.equal(slotLabel(slots, [1]), '1.2');
  assert.equal(slotLabel(slots, [1, 2, 3]), '1.2–2.2');
  assert.equal(slotLabel(slots, [0, 2]), '1.1, 2.1');
  assert.equal(slotLabel(slots, []), '');
});

const REAL = new URL('../scratch/hmt-current.cex', import.meta.url);
test('real release: in both editions of the Venetus A the tokens of a scanned line align with its scansion', { skip: !existsSync(REAL) }, () => {
  const index = buildTextIndex(parseRelease(readFileSync(REAL, 'utf8')));
  for (const kind of ['normalized', 'diplomatic']) {
    const t = /** @type {any} */ (index.get(`urn:cts:greekLit:tlg0012.tlg001.msA.${kind}:`));
    let aligned = 0, scanned = 0;
    t.refs.forEach((ref, i) => {
      if (!hexameterRefs([ref]).length) return;
      const text = t.raw ?? t.texts;
      const r = scanLineDisplay(text[i]).readings[0];
      if (!r) return;
      scanned++;
      const l = lineSlots(text[i], r);
      if (l && [...l.positions.values()].every(p => p.indexes.length > 0 && p.label)) aligned++;
    });
    assert.ok(scanned > 15000);
    assert.equal(aligned, scanned, kind);
  }
});
