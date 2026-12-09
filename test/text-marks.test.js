import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stripMarks, forDisplay, isDiplomaticUrn, marksShown, setMarksShown, onMarksChange } from '../src/text-marks.js';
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

test('the marks are shown by default and forDisplay follows the choice', () => {
  assert.equal(marksShown(), true);
  assert.equal(forDisplay('a_b', 'diplomatic'), 'a_b');
  setMarksShown(false, false);
  assert.equal(forDisplay('a_b', 'diplomatic'), 'ab');
  assert.equal(forDisplay('a_b', 'normalized'), 'a_b');
  setMarksShown(true, false);
});

test('a text index follows the choice in place, for diplomatic texts only, and the listeners hear of it', () => {
  const ix = buildTextIndex(parseRelease(CEX));
  const pk = 'urn:cts:greekLit:tlg0012.tlg001.msA:1.1';
  assert.equal(passageText(ix, pk, 'diplomatic').parts[0].text, 'Μῆ_νιν ἄ^ειδε ι+');
  let heard = null;
  onMarksChange(s => { heard = s; });
  setMarksShown(false, false);
  assert.equal(heard, false);
  assert.equal(passageText(ix, pk, 'diplomatic').parts[0].text, 'Μῆνιν ἄειδε ι');
  assert.equal(passageText(ix, pk, 'normalized').parts[0].text, 'Μῆνιν ἄειδε ι');
  const later = buildTextIndex(parseRelease(CEX));   // an index built while the marks are off starts without them
  assert.equal(passageText(later, pk, 'diplomatic').parts[0].text, 'Μῆνιν ἄειδε ι');
  setMarksShown(true, false);
  assert.equal(passageText(ix, pk, 'diplomatic').parts[0].text, 'Μῆ_νιν ἄ^ειδε ι+');
  assert.equal(passageText(later, pk, 'diplomatic').parts[0].text, 'Μῆ_νιν ἄ^ειδε ι+');
});
