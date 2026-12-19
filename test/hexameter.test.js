import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  Hexameter, HEXAMETER_COLUMNS, scannedUrn, cleanScanText, defaultAccepted, hexameterRefs, scanPassage, hexameterCex, citeIdentifiers, scanMsId, defaultCollectionUrn, isScanCollectionUrn, filterScanRows, sortScanRows, scanLineDisplay, QUANTITY_MARKS,
} from '../src/hexameter.js';
import { bucolicOfFields, readingDisplay } from '../src/hexameter.js';
import { parseScanCex } from '../src/scan-merge.js';
import { parseRelease } from '../src/hmt-release.js';
import { buildTextIndex } from '../src/text-index.js';

const MS = 'urn:cts:greekLit:tlg0012.tlg001.msA.normalized:';
// The first five lines of the Iliad, and what scratch/hexameter-scansion.html makes of them (scratch/hexameter-scansion.tsv).
const ILIAD = [
  'Μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος',
  "οὐλομένην, ἣ μυρί' Ἀχαιοῖς ἄλγε' ἔθηκε,",
  "πολλὰς δ' ἰφθίμους ψυχὰς Ἄϊδι προΐαψεν",
  'ἡρώων, αὐτοὺς δὲ ἑλώρια τεῦχε κύνεσσιν',
  "οἰωνοῖσί τε πᾶσι, Διὸς δ' ἐτελείετο βουλή,",
];
const feet = r => [1, 2, 3, 4, 5, 6].map(i => r['foot' + i]).join('|');
const sylls = r => [1, 2, 3, 4, 5, 6].map(i => r['syll' + i]).join(' | ');

test('the columns are those of the grid, in order', () => {
  assert.equal(HEXAMETER_COLUMNS.join('|'), 'accepted|texturn|result|status|text|foot1|foot2|foot3|foot4|foot5|foot6|syll1|syll2|syll3|syll4|syll5|syll6|caesura|bucolic');
});

test('scannedUrn names the exemplar scanned; the quantity marks and extra white space are not scanned', () => {
  assert.equal(scannedUrn(MS + '1.1'), 'urn:cts:greekLit:tlg0012.tlg001.msA.scanned:1.1');
  assert.equal(cleanScanText('  μῆ_νιν ἄ^ειδε  θεὰ Πηλ+ηϊάδεω '), 'μῆνιν ἄειδε θεὰ Πηληϊάδεω');
});

test('accepted is true only for one reading without a complaint', () => {
  assert.equal(defaultAccepted('ok', '1/1'), true);
  assert.equal(defaultAccepted('multiple readings (2)', '1/2'), false);
  assert.equal(defaultAccepted('no scansion', '0/0'), false);
  assert.equal(defaultAccepted('ok', '1/2'), false);
});

test('Iliad 1.1: feet, syllables, caesura after the first syllable of the third foot', () => {
  const [r, ...more] = scanPassage(MS, '1.1', ILIAD[0]);
  assert.equal(more.length, 0);
  assert.equal(r.texturn, 'urn:cts:greekLit:tlg0012.tlg001.msA.scanned:1.1');
  assert.deepEqual([r.result, r.status, r.accepted, r.text], ['1/1', 'ok', true, ILIAD[0]]);
  assert.equal(feet(r), '-uu|-uu|--|-uu|-uu|-x');
  assert.equal(sylls(r), 'Μῆ νιν ἄ | ει δε θε | ὰ Πη | λη ϊ ά | δεω Ἀ χι | λῆ ος');
  assert.equal(r.caesura, '3.1');
});

test('the other lines of the sample file', () => {
  const rows = ILIAD.map((t, i) => scanPassage(MS, '1.' + (i + 1), t));
  assert.deepEqual(rows.map(r => r.length), [1, 1, 2, 1, 1]);
  assert.deepEqual(rows.map(r => feet(r[0])), ['-uu|-uu|--|-uu|-uu|-x', '-uu|--|-uu|--|-uu|-x', '--|--|--|-uu|-uu|-x', '--|--|-uu|-uu|-uu|-x', '--|-uu|-uu|-uu|-uu|-x']);
  assert.deepEqual(rows.map(r => r[0].caesura), ['3.1', '3.2', '3.1', '3.1', '3.2']);
  assert.equal(sylls(rows[1][0]), "οὐ λο μέ | νην, ἣ | μυ ρί' Ἀ | χαι οῖς | ἄλ γε' ἔ | θη κε,");
  // 1.3 has two readings: a row for each, neither accepted
  const [a, b] = rows[2];
  assert.deepEqual([a.result, b.result, a.status, b.status, a.accepted, b.accepted], ['1/2', '2/2', 'multiple readings (2)', 'multiple readings (2)', false, false]);
  assert.equal(feet(b), '--|--|-uu|--|-uu|-x');
  assert.equal(sylls(b), 'πολ λὰς | δ\' ἰφ θί | μους ψυ χὰς | Ἄ ϊ | δι προ ΐ | αψ εν');
});

test('a line that cannot be scanned still has a row, with its reason', () => {
  const [r] = scanPassage(MS, '1.44', 'βῆ δε κατ Οὐλύμποιο καρήνων χοώμενος κῆρ.');
  assert.deepEqual([r.result, r.status, r.accepted, r.caesura, feet(r)], ['0/0', 'no scansion', false, '', '|||||']);
  assert.equal(scanPassage(MS, '2.3', ' _ ')[0].status, 'blank');
});

test('hexameterRefs leaves out the titles of books', () => {
  assert.deepEqual(hexameterRefs(['1.title', '1.1', '1.2', '6.386del', '2.title']), ['1.1', '1.2', '6.386del']);
});

const COLL = 'urn:cite2:hmt:msA-scansion.v1:';

test('hexameterCex: header line with urn first, then a line for each row; pipes, tabs and line breaks in a value are spaces', () => {
  const rows = [...scanPassage(MS, '1.1', ILIAD[0]), ...scanPassage(MS, '1.3', ILIAD[2])];
  rows[1].text = 'a|b\tc\nd';
  const lines = hexameterCex(rows, COLL).split('\n');
  assert.equal(lines[0], ['urn', ...HEXAMETER_COLUMNS].join('|'));
  assert.equal(lines.length, 5);                                   // header, three rows, and the end of the last line
  assert.ok(lines.slice(1, 4).every(l => l.split('|').length === HEXAMETER_COLUMNS.length + 1));
  assert.deepEqual(lines[1].split('|').slice(0, 5), [COLL + '1', 'true', 'urn:cts:greekLit:tlg0012.tlg001.msA.scanned:1.1', '1/1', 'ok']);
  assert.equal(lines[2].split('|')[5], 'a b c d');
  assert.equal(lines[2].split('|')[1], 'false');
  assert.equal(lines[1].split('|')[18], '3.1');
  assert.throws(() => hexameterCex(rows, 'urn:cite2:hmt:msA-scansion.v1:3'), /collection-level/);
});

test('citeIdentifiers: a number for each text URN in order, a letter sequence when a passage has several scansions', () => {
  const rows = [...scanPassage(MS, '1.1', ILIAD[0]), ...scanPassage(MS, '1.2', ILIAD[1]), ...scanPassage(MS, '1.3', ILIAD[2]), ...scanPassage(MS, '1.4', ILIAD[3])];
  assert.equal(rows.length, 5);
  const ids = citeIdentifiers(rows);
  assert.deepEqual(rows.map(r => ids.get(r)), ['1', '2', '3a', '3b', '4']);
  // numbers follow the order of the rows, not the references
  const swapped = [rows[1], rows[0]];
  assert.deepEqual(swapped.map(r => citeIdentifiers(swapped).get(r)), ['1', '2']);
  // many readings: z is followed by aa
  const many = Array.from({ length: 28 }, () => ({ texturn: 'x' }));
  const m = citeIdentifiers(many);
  assert.deepEqual([many[0], many[25], many[26], many[27]].map(r => m.get(r)), ['1a', '1z', '1aa', '1ab']);
  // a part of the rows keeps the identifiers it has in the whole
  const part = hexameterCex([rows[3], rows[4]], COLL, rows).split('\n');
  assert.deepEqual([part[1].split('|')[0], part[2].split('|')[0]], [COLL + '3b', COLL + '4']);
});

test('the collection URN: the default from the text URN, and what is a collection-level URN', () => {
  assert.equal(scanMsId('urn:cts:greekLit:tlg0012.tlg001.msA.scanned:1.1'), 'msA');
  assert.equal(scanMsId('nonsense'), '');
  assert.equal(defaultCollectionUrn('msA'), COLL);
  assert.ok(isScanCollectionUrn(COLL));
  for (const bad of ['', 'urn:cite2:hmt:msA-scansion.v1', 'urn:cite2:hmt:msA-scansion.v1:3', 'urn:cts:greekLit:tlg0012.tlg001:', 'urn:cite2:hmt:msA scansion.v1:']) assert.ok(!isScanCollectionUrn(bad), bad);
});

test('filterScanRows: a book, a line, a range, and what is not a passage', () => {
  const mk = refs => refs.map(ref => ({ ref, accepted: false }));
  const rows = mk(['1.1', '1.2', '1.3', '1.3', '1.4', '2.1', '2.2', '10.1']);
  const refs = f => f.rows.map(r => r.ref).join(' ');
  assert.equal(refs(filterScanRows(rows, '')), '1.1 1.2 1.3 1.3 1.4 2.1 2.2 10.1');
  assert.equal(refs(filterScanRows(rows, '1')), '1.1 1.2 1.3 1.3 1.4');
  assert.equal(refs(filterScanRows(rows, '2')), '2.1 2.2');
  assert.equal(refs(filterScanRows(rows, '1.3')), '1.3 1.3');            // both readings of the line
  assert.equal(refs(filterScanRows(rows, '1.2-1.4')), '1.2 1.3 1.3 1.4');
  assert.equal(refs(filterScanRows(rows, '1.2-4')), '1.2 1.3 1.3 1.4');
  assert.equal(refs(filterScanRows(rows, '1-2')), '1.1 1.2 1.3 1.3 1.4 2.1 2.2');
  assert.ok('error' in filterScanRows(rows, '3'));
  assert.ok('error' in filterScanRows(rows, '1.99'));
});

test('filterScanRows: the order is that of the text, which need not look sequential', () => {
  const rows = ['1.2', '1.1', '1.3', '2.1', '1.4', '2.2'].map(ref => ({ ref, accepted: false }));
  const refs = f => f.rows.map(r => r.ref).join(' ');
  assert.equal(refs(filterScanRows(rows, '1.1-1.2')), '1.2 1.1');          // 1.2 comes first in this text; still the stretch between them
  assert.equal(refs(filterScanRows(rows, '1.2-1.1')), '1.2 1.1');
  assert.equal(refs(filterScanRows(rows, '1.1-1.3')), '1.1 1.3');          // 1.2 is before 1.1 here, so it is outside
  assert.equal(refs(filterScanRows(rows, '1.3-1.4')), '1.3 2.1 1.4');      // the stretch includes what lies between
  assert.equal(refs(filterScanRows(rows, '1')), '1.2 1.1 1.3 1.4');        // a book is its own rows, not a stretch
  assert.equal(refs(filterScanRows(rows, '1.2-3')), '1.2 1.1 1.3');
  assert.ok('error' in filterScanRows(rows, '1.1-1.9'));
});

// ---- the real release (see scratch/, which git ignores) -------------------------------------------------------------------

const REAL = new URL('../scratch/hmt-current.cex', import.meta.url);
test('real release: the normalized Iliad of the Venetus A is scanned, mostly with one reading', { skip: !existsSync(REAL) }, () => {
  const t = buildTextIndex(parseRelease(readFileSync(REAL, 'utf8'))).get(MS);
  const refs = hexameterRefs(t.refs);
  assert.ok(refs.length > 15000 && !refs.some(r => /title/.test(r)));
  const rows = refs.flatMap(ref => scanPassage(MS, ref, (t.raw || t.texts)[t.pos.get(ref)]));
  const lines = new Set(rows.map(r => r.ref));
  assert.equal(lines.size, refs.length, 'every line has at least one row');
  const one = rows.filter(r => r.status === 'ok').length;
  assert.ok(one > 0.9 * refs.length, `${one} of ${refs.length} lines have one reading`);
  for (const r of rows) {
    assert.equal(r.accepted, r.status === 'ok' && r.result === '1/1', r.texturn);
    assert.match(r.result, /^\d+\/\d+$/);
    if (r.result !== '0/0') {
      assert.deepEqual([1, 2, 3, 4, 5, 6].map(i => r['foot' + i]).map(f => /^(-uu|--|-x)$/.test(f)), [true, true, true, true, true, true], `${r.ref} ${r.result}`);
      assert.ok(r.foot6 === '-x' && [1, 2, 3, 4, 5].every(i => r['foot' + i] !== '-x'), r.ref);
      assert.equal([1, 2, 3, 4, 5, 6].map(i => r['syll' + i].split(' ').length).length, 6);
      assert.match(r.caesura, /^([3-6]\.[1-3])?$/, `${r.ref} caesura ${r.caesura}`);
    }
  }
  const first = rows.find(r => r.ref === '1.1');
  assert.deepEqual([first.status, first.caesura, feet(first)], ['ok', '3.1', '-uu|-uu|--|-uu|-uu|-x']);
});

test('bucolic: a word break before the fifth foot', () => {
  const rows = ILIAD.map((t, i) => scanPassage(MS, '1.' + (i + 1), t));
  // 1.1 Πηληϊάδεω is divided inside the word; 1.2 has Ἀχαιοῖς | ἄλγε'; 1.4 has ἑλώρια | τεῦχε; 1.5 Διὸς δ' ἐτε|λείετο is not a break
  assert.deepEqual(rows[2].map(r => r.bucolic), ['false', 'false']);
  assert.equal(rows[0][0].bucolic, 'false');
  assert.equal(rows[1][0].bucolic, 'true');
  assert.equal(rows[3][0].bucolic, 'true');
  assert.equal(rows[4][0].bucolic, 'false');
  const failed = scanPassage(MS, '9.9', 'ὁ');
  assert.equal(failed[0].bucolic, '');
  assert.equal(bucolicOfFields('α β γ δ ε', ['α', 'β', 'γ']), '');
  assert.equal(bucolicOfFields('Μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος', ['Μῆ νιν ἄ', 'ει δε θε', 'ὰ Πη', 'λη ϊ ά']), 'false');
  assert.equal(bucolicOfFields("πολλὰς δ' ἰφθίμους ψυχὰς Ἄϊδι προΐαψεν", ['πολ λὰς', "δ' ἰφ θί", 'μους ψυ', 'χὰς Ἄ']), 'false');
  assert.equal(hexameterCex(rows.flat(), 'urn:cite2:hmt:msA-scansion.v1:').split('\n')[0].split('|').pop(), 'bucolic');
});

test('real release: bucolic agrees with the word ends of the reading', { skip: !existsSync(REAL) }, () => {
  const t = buildTextIndex(parseRelease(readFileSync(REAL, 'utf8'))).get('urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:');
  let n = 0, yes = 0;
  t.refs.forEach((ref, i) => {
    if (!hexameterRefs([ref]).length) return;
    const a = Hexameter.analyse(Hexameter.clean(cleanScanText((t.raw ?? t.texts)[i])));
    for (const r of a.readings.filter(x => x.layout.feet.length === 6 && x.layout.syllables.length === 6)) {
      const d = readingDisplay(r);
      const f5 = d.syllables.map((s, k) => (s.foot ? k : -1)).filter(k => k >= 0)[3];
      const expected = d.syllables[f5 - 1].wordEnd ? 'true' : 'false';
      const row = scanPassage(MS, ref, (t.raw ?? t.texts)[i]).find(x => x.syll1 === r.layout.syllables[0] && x.syll4 === r.layout.syllables[3] && x.syll5 === r.layout.syllables[4]);
      assert.equal(row.bucolic, expected, ref);
      n++; if (expected === 'true') yes++;
    }
  });
  assert.ok(n > 15000 && yes > n * 0.2 && yes < n * 0.9, `${yes} of ${n}`);
});

test('a scansion file without the bucolic column is still read: the value is worked out from the text and syllables', () => {
  const rows = ILIAD.slice(0, 2).map((t, i) => scanPassage(MS, '1.' + (i + 1), t)).flat();
  const withCol = hexameterCex(rows, 'urn:cite2:hmt:msA-scansion.v1:');
  const lines = withCol.trimEnd().split('\n').map(l => l.split('|'));
  const old = lines.map(f => f.slice(0, -1).join('|')).join('\n');
  assert.deepEqual(parseScanCex(old).map(r => r.bucolic), ['false', 'true']);
  assert.deepEqual(parseScanCex(withCol).map(r => r.bucolic), ['false', 'true']);
});

test('sortScanRows: ascending, descending, numeric-aware, empties last, original order restored', () => {
  const rows = ['1.10', '1.2', '1.1'].map((ref, i) => ({ ref, accepted: i === 1, result: '1/1', text: i === 2 ? '' : 'x' + i }));
  const order = new Map(rows.map((r, i) => [r, i]));
  assert.deepEqual(sortScanRows(rows, 'ref', 1, order).map(r => r.ref), ['1.1', '1.2', '1.10']);
  assert.deepEqual(sortScanRows(rows, 'ref', -1, order).map(r => r.ref), ['1.10', '1.2', '1.1']);
  assert.deepEqual(sortScanRows(rows, 'text', 1, order).map(r => r.ref), ['1.10', '1.2', '1.1']);
  assert.deepEqual(sortScanRows(rows, 'text', -1, order).map(r => r.ref), ['1.2', '1.10', '1.1']);   // empty stays last
  assert.deepEqual(sortScanRows(rows, 'accepted', -1, order).map(r => r.ref), ['1.2', '1.10', '1.1']);  // true first, then scan order
  assert.deepEqual(sortScanRows(rows, '', 0, order).map(r => r.ref), ['1.10', '1.2', '1.1']);
  assert.deepEqual(rows.map(r => r.ref), ['1.10', '1.2', '1.1']);   // input untouched
});

test('scanLineDisplay: a quantity for every syllable, six feet, caesura, last syllable anceps', () => {
  const r = scanLineDisplay('Μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος');
  assert.equal(r.status, 'ok');
  assert.equal(r.readings.length, 1);
  const [one] = r.readings;
  assert.equal(one.syllables.map(s => s.q).join(''), '-uu-uu---uu-uu-x');
  assert.equal(one.syllables.length, 16);
  assert.equal(one.syllables.filter(s => s.foot).length, 5);           // the first syllable of feet 2 to 6
  assert.equal(one.syllables.at(-1).q, 'x');
  assert.equal(one.caesuraAfter, 6);                                    // code 3.1: after the first syllable of foot 3
  assert.equal(one.syllables[6].text, 'ὰ');
  assert.ok(one.syllables.every(s => s.text && !s.text.includes(Hexameter.MARK)));
  assert.equal(one.syllables.map(s => QUANTITY_MARKS[s.q]).join('').length, 16);
});

test('scanLineDisplay: marks removed, several readings, blank and unscannable lines', () => {
  assert.equal(scanLineDisplay('   ').status, 'blank');
  assert.equal(scanLineDisplay('nonsense line').readings.length, 0);
  const m = scanLineDisplay("πολλὰς δ' ἰφθίμους ψυχὰς Ἄϊδι προΐαψεν");
  assert.equal(m.status, 'multiple readings (2)');
  assert.equal(m.readings.length, 2);
  assert.equal(scanLineDisplay('Μῆνιν ἄειδε θεὰ_ Πηληϊάδεω Ἀχιλῆος').status, 'ok');
});

test('scannedUrn also accepts a diplomatic URN', () => {
  assert.equal(scannedUrn('urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:1.1'), 'urn:cts:greekLit:tlg0012.tlg001.msA.scanned:1.1');
});
