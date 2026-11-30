import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRelease } from '../src/hmt-release.js';
import { checkDse } from '../src/dse-check.js';

const T = 'urn:cts:greekLit:tlg0012.tlg001';
const S = 'urn:cts:greekLit:tlg5026';
const CEX = `#!datamodels
Collection|Model|Label|Description
urn:cite2:hmt:msA.v1:|urn:cite2:hmt:datamodels.v1:codexmodel|Codex|x
urn:cite2:hmt:e3pages.v1:|urn:cite2:hmt:datamodels.v1:codexmodel|Codex|x
urn:cite2:hmt:msB.v1:|urn:cite2:hmt:datamodels.v1:codexmodel|Codex|x
#!citecollections
URN|Description|Labelling property|Ordering property|License
urn:cite2:hmt:msA.v1:|Venetus A manuscript|urn:cite2:hmt:msA.v1.label:|urn:cite2:hmt:msA.v1.sequence:|CC
urn:cite2:hmt:e3pages.v1:|Escorial Y 1.1 manuscript|urn:cite2:hmt:e3pages.v1.label:|urn:cite2:hmt:e3pages.v1.sequence:|CC
urn:cite2:hmt:msB.v1:|Venetus B manuscript|urn:cite2:hmt:msB.v1.label:|urn:cite2:hmt:msB.v1.sequence:|CC
#!citedata
sequence|urn|rv|label|image
1|urn:cite2:hmt:msA.v1:1r|recto|Venetus A, folio 1, recto|urn:cite2:hmt:vaimg.2017a:I1
1|urn:cite2:hmt:e3pages.v1:1v|verso|Escorial, folio 1, verso|urn:cite2:hmt:e3bifolio.v1:B1
1|urn:cite2:hmt:msB.v1:1r|recto|Venetus B, folio 1, recto|urn:cite2:hmt:vbimg.2017a:I1
#!ctscatalog
urn|citationScheme|groupName|workTitle|versionLabel|exemplarLabel|online|language
${T}.msA:|book,line|Homeric poetry|Iliad|Venetus A (Marciana 454 = 822)||true|grc
${T}.e3:|book,line|Homeric poetry|Iliad|Escorial, Upsilon 1.1||true|grc
${T}.msB:|book,line|Homeric poetry|Iliad|Venetus B (Marciana 453 = 821)||true|grc
${S}.msAint.hmt:|book,scholion|Scholia|Interior scholia|HMT edition of the Venetus A||true|grc
#!ctsdata
${T}.msA.normalized:1.1|a
${T}.e3.normalized:1.1|a
${T}.msB.normalized:1.1|a
${S}.msAint.hmt.normalized:1.10.comment|c
#!citerelationset
urn|urn:cite2:hmt:hmtdse.v1:all
label|DSE

passage|imageroi|surface
${T}.msA:1.1|urn:cite2:hmt:vaimg.2017a:I1@0.1,0.1,0.1,0.1|urn:cite2:hmt:msA.v1:1r
${T}.e3:1.1|urn:cite2:hmt:e3bifolio.v1:B1@0.1,0.1,0.1,0.1|urn:cite2:hmt:e3pages.v1:1v
${S}.msAint.hmt:1.10|urn:cite2:hmt:vaimg.2017a:I1@0.2,0.1,0.1,0.1|urn:cite2:hmt:msA.v1:1r
${S}.msAint.hmt:1.10|urn:cite2:hmt:vaimg.2017a:I1@0.3,0.1,0.1,0.1|
`;

test('checkDse: each text has the codex its DSE records name; one with no records, the codex its label names', () => {
  const by = Object.fromEntries(checkDse(parseRelease(CEX)).versions.map(v => [v.version.split(':')[3], [v.codex, v.codexLabel]]));
  assert.deepEqual(by['tlg0012.tlg001.msA'], ['urn:cite2:hmt:msA.v1:', 'Venetus A manuscript']);
  assert.deepEqual(by['tlg0012.tlg001.e3'], ['urn:cite2:hmt:e3pages.v1:', 'Escorial Y 1.1 manuscript']);
  assert.deepEqual(by['tlg5026.msAint.hmt'], ['urn:cite2:hmt:msA.v1:', 'Venetus A manuscript']);
  assert.deepEqual(by['tlg0012.tlg001.msB'], ['urn:cite2:hmt:msB.v1:', 'Venetus B manuscript'], 'no records: from the label');
});
