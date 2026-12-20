import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRelease } from '../src/hmt-release.js';
import { momProblems, countInvalid } from '../src/mom-problems.js';

const T = 'urn:cts:greekLit:tlg0012.tlg001';
const S = 'urn:cts:greekLit:tlg5026';
const CEX = `#!datamodels
Collection|Model|Label|Description
urn:cite2:hmt:msA.v1:|urn:cite2:hmt:datamodels.v1:codexmodel|Codex|x
#!citecollections
URN|Description|Labelling property|Ordering property|License
urn:cite2:hmt:msA.v1:|Venetus A manuscript|urn:cite2:hmt:msA.v1.label:|urn:cite2:hmt:msA.v1.sequence:|CC
#!citedata
sequence|urn|rv|label|image
1|urn:cite2:hmt:msA.v1:1r|recto|Venetus A, folio 1, recto|urn:cite2:hmt:vaimg.2017a:I1
2|urn:cite2:hmt:msA.v1:2v|verso|Venetus A, folio 2, verso|urn:cite2:hmt:vaimg.2017a:I3
3|urn:cite2:hmt:msA.v1:7v|verso|Venetus A, folio 7, verso|urn:cite2:hmt:vaimg.2017a:I4
4|urn:cite2:hmt:msA.v1:12r|recto|Venetus A, folio 12, recto|urn:cite2:hmt:vaimg.2017a:I2
5|urn:cite2:hmt:msA.v1:13r|recto|Venetus A, folio 13, recto|urn:cite2:hmt:vaimg.2017a:I6
#!ctscatalog
urn|citationScheme|groupName|workTitle|versionLabel|exemplarLabel|online|language
${T}.msA:|book,line|Homeric poetry|Iliad|Version A||true|grc
${S}.msAint.hmt:|book,scholion|Scholia|Interior scholia|HMT edition||true|grc
#!datamodels
Collection|Model|Label|Description
urn:cite2:hmt:commentary.v1:all|urn:cite2:cite:datamodels.v1:commentarymodel|Commentary|x
#!ctsdata
${T}.msA.normalized:1.1|line one
${T}.msA.normalized:1.62|line sixty-two
${S}.msAint.hmt.normalized:1.10.lemma|lemma 10
${S}.msAint.hmt.normalized:1.10.comment|comment 10
${S}.msAint.hmt.diplomatic:1.10.comment|DIPL comment 10
${S}.msAint.hmt.normalized:1.11.lemma|lemma 11
${S}.msAint.hmt.normalized:2.5.comment|comment 2.5
${S}.msAint.hmt.normalized:3.7.comment|comment 3.7
${S}.msAint.hmt.normalized:3.8.comment|λόγος €x€
${S}.msAint.hmt.normalized:4.9.comment|comment 4.9 (no entry)
${S}.msAint.hmt.normalized:5.1.comment|comment 5.1
#!citerelationset
urn|urn:cite2:hmt:hmtdse.v1:all
label|DSE
passage|imageroi|surface
${S}.msAint.hmt:3.8|urn:cite2:hmt:vaimg.2017a:I1@0.1,0.1,0.1,0.1|urn:cite2:hmt:msA.v1:1r
${T}.msA:1.62|urn:cite2:hmt:vaimg.2017a:I2@0.1,0.1,0.1,0.1|urn:cite2:hmt:msA.v1:12r
${T}.msA:1.5|urn:cite2:hmt:vaimg.2017a:I2@0.1,0.3,0.1,0.1|urn:cite2:hmt:msA.v1:12r
${T}.msA:2.1|urn:cite2:hmt:vaimg.2017a:I3@0.1,0.1,0.1,0.1|urn:cite2:hmt:msA.v1:2v
${S}.msAint.hmt:9.9|urn:cite2:hmt:vaimg.2017a:I2@0.5,0.1,0.1,0.1|urn:cite2:hmt:msA.v1:12r
${S}.msAint.hmt:8.8.comment|urn:cite2:hmt:vaimg.2017a:I4@0.5,0.1,0.1,0.1|urn:cite2:hmt:msA.v1:7v
${S}.msAint.hmt:7.7|urn:cite2:hmt:vaimg.2017a:I5@0.5,0.1,0.1,0.1|
${S}.msAint.hmt:1.10|urn:cite2:hmt:vaimg.2017a:I6@0.5,0.5,0.1,0.1|urn:cite2:hmt:msA.v1:13r
${S}.msAint.hmt:4.9|urn:cite2:hmt:vaimg.2017a:I4@0.1,0.5,0.1,0.1|urn:cite2:hmt:msA.v1:7v
${T}.msA:99.99|urn:cite2:hmt:vaimg.2017a:I2@0.6,0.1,0.1,0.1|urn:cite2:hmt:msA.v1:12r
#!citerelationset
urn|urn:cite2:hmt:commentary.v1:all
label|Commentary

scholion|iliad
${S}.msAint.hmt:1.10|${T}.msA:1.62
${S}.msAint.hmt:1.11|${T}.msA:13.UNKNOWN
${S}.msAint.hmt:2.5|${T}.msA:1.5
${S}.msAint.hmt:2.5|${T}.msA:2.1
${S}.msAint.hmt:3.7|${T}.msA:UNKNOWN
${S}.msAint.hmt:3.8|${T}.msA:3.8
${S}.msAint.hmt:5.1|${T}.msA:25.1
`;

test('countInvalid: characters outside the valid set', () => {
  assert.equal(countInvalid('λόγος x'), 1, 'Latin x is not valid');
  assert.equal(countInvalid('€€'), 2);
  assert.equal(countInvalid('μῆνιν ἄειδε'), 0);
});

test('momProblems: DSE inconsistencies, commentary index problems and invalid characters by page', () => {
  const [codex] = momProblems(parseRelease(CEX));
  const at = id => codex.byPage.get('urn:cite2:hmt:msA.v1:' + id);
  assert.equal(at('1r').invalidChars, 3, '€x€ in the normalized text of scholion 3.8 in the one passage on the page');
  assert.equal(at('1r').dse, 0);
  assert.equal(at('1r').total, at('1r').dse + at('1r').commentary + at('1r').unknownLines + at('1r').invalidChars);
  assert.equal(at('13r').offPage, 1, 'scholion 1.10 is on this page, indexed to line 1.62 on 12r');
  assert.equal(at('7v').unindexed, 1, 'scholion 4.9 is on this page and the index does not name it');
  for (const p of codex.pages) { const x = at(p.urn.split(':').pop()); assert.equal(x.total, x.dse + x.commentary + x.unknownLines + x.invalidChars); }
  assert.equal(at('12r').unknownLines, 2, 'DSE records for lines 1.5 and 99.99, which the text lacks');
});
