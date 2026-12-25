import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stripMarks, unicodeMarks, withMarks, forDisplay, isDiplomaticUrn, marksMode, setMarksMode, onMarksChange } from '../src/text-marks.js';
import { buildTextIndex, passageText } from '../src/text-index.js';
import { parseRelease } from '../src/hmt-release.js';

const CEX = `#!cexversion
3.0.2

#!ctsdata
urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:1.1|Μῆ_νιν ἄ^ειδε ι+
urn:cts:greekLit:tlg0012.tlg001.msA.normalized:1.1|Μῆνιν ἄειδε ι
`;

test('stripMarks drops _, ^ and +, and nothing else', () => {
  assert.equal(stripMarks('ἀ_ν^δρ+α: ’ , . `x`'), 'ἀνδρα: ’ , . `x`');
  assert.ok(isDiplomaticUrn('urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:'));
  assert.ok(!isDiplomaticUrn('urn:cts:greekLit:tlg0012.tlg001.msA.normalized:'));
});

test('unicodeMarks: _ is the combining macron, ^ the combining breve, + the combining diaeresis', () => {
  assert.equal(unicodeMarks('ἀ_ν^δρ+α'), 'ἀ\u0304ν\u0306δρ\u0308α');
  assert.equal(withMarks('a_b^c+d', 'ascii'), 'a_b^c+d');
  assert.equal(withMarks('a_b^c+d', 'none'), 'abcd');
  assert.equal(withMarks('a_b^c+d', 'unicode'), 'a\u0304b\u0306c\u0308d');
});

test('Unicode is the default and forDisplay follows the choice', () => {
  assert.equal(marksMode(), 'unicode');
  assert.equal(forDisplay('a_b', 'diplomatic'), 'a\u0304b');
  setMarksMode('ascii', false);
  assert.equal(forDisplay('a_b', 'diplomatic'), 'a_b');
  setMarksMode('none', false);
  assert.equal(forDisplay('a_b', 'diplomatic'), 'ab');
  assert.equal(forDisplay('a_b', 'normalized'), 'a_b');
  setMarksMode('bogus', false);   // not a mode: ignored
  assert.equal(marksMode(), 'none');
  setMarksMode('unicode', false);
});

test('a text index follows the choice in place, for diplomatic texts only, and the listeners hear of it', () => {
  const ix = buildTextIndex(parseRelease(CEX));
  const pk = 'urn:cts:greekLit:tlg0012.tlg001.msA:1.1';
  assert.equal(passageText(ix, pk, 'diplomatic').parts[0].text, 'Μῆ\u0304νιν ἄ\u0306ειδε ι\u0308', 'Unicode at first');
  let heard = null;
  onMarksChange(m => { heard = m; });
  setMarksMode('none', false);
  assert.equal(heard, 'none');
  assert.equal(passageText(ix, pk, 'diplomatic').parts[0].text, 'Μῆνιν ἄειδε ι');
  assert.equal(passageText(ix, pk, 'normalized').parts[0].text, 'Μῆνιν ἄειδε ι');
  const later = buildTextIndex(parseRelease(CEX));   // an index built while the marks are off starts without them
  assert.equal(passageText(later, pk, 'diplomatic').parts[0].text, 'Μῆνιν ἄειδε ι');
  setMarksMode('ascii', false);
  assert.equal(passageText(ix, pk, 'diplomatic').parts[0].text, 'Μῆ_νιν ἄ^ειδε ι+');
  assert.equal(passageText(later, pk, 'diplomatic').parts[0].text, 'Μῆ_νιν ἄ^ειδε ι+');
  assert.deepEqual(ix.get('urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:').raw, ['Μῆ_νιν ἄ^ειδε ι+'], 'the raw text never changes');
  setMarksMode('unicode', false);
  assert.equal(passageText(later, pk, 'diplomatic').parts[0].text, 'Μῆ\u0304νιν ἄ\u0306ειδε ι\u0308');
});
