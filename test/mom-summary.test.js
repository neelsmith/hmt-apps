import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { parseRelease } from '../src/hmt-release.js';
import { buildTextIndex } from '../src/text-index.js';
import { codices } from '../src/codices.js';
import { momProblems } from '../src/mom-problems.js';
import { editedCodices, errorsByMs, byBookTotal, commentaryTotal } from '../src/mom-summary.js';

const T = 'urn:cts:greekLit:tlg0012.tlg001';
const CEX = `#!datamodels
Collection|Model|Label|Description
urn:cite2:hmt:msA.v1:|urn:cite2:hmt:datamodels.v1:codexmodel|Codex|x
urn:cite2:hmt:msB.v1:|urn:cite2:hmt:datamodels.v1:codexmodel|Codex|x
#!citecollections
URN|Description|Labelling property|Ordering property|License
urn:cite2:hmt:msA.v1:|Venetus A manuscript|urn:cite2:hmt:msA.v1.label:|urn:cite2:hmt:msA.v1.sequence:|CC
urn:cite2:hmt:msB.v1:|Venetus B manuscript|urn:cite2:hmt:msB.v1.label:|urn:cite2:hmt:msB.v1.sequence:|CC
#!citedata
sequence|urn|rv|label|image
1|urn:cite2:hmt:msA.v1:1r|recto|Venetus A, folio 1, recto|urn:cite2:hmt:vaimg.2017a:I1
2|urn:cite2:hmt:msA.v1:2v|verso|Venetus A, folio 2, verso|urn:cite2:hmt:vaimg.2017a:I3
#!citedata
sequence|urn|rv|label|image
1|urn:cite2:hmt:msB.v1:1r|recto|Venetus B, folio 1, recto|urn:cite2:hmt:vbimg.2017a:I1
#!ctscatalog
urn|citationScheme|groupName|workTitle|versionLabel|exemplarLabel|online|language
${T}.msA:|book,line|Homeric poetry|Iliad|Version A||true|grc
#!datamodels
Collection|Model|Label|Description
urn:cite2:hmt:commentary.v1:all|urn:cite2:cite:datamodels.v1:commentarymodel|Commentary|x
#!ctsdata
${T}.msA.normalized:1.1|line one
#!citerelationset
urn|urn:cite2:hmt:commentary.v1:all
label|x
scholion|iliad
#!citerelationset
urn|urn:cite2:hmt:hmtdse.v1:all
label|DSE
passage|imageroi|surface
${T}.msA:1.1|urn:cite2:hmt:vaimg.2017a:I1@0.1,0.1,0.1,0.1|urn:cite2:hmt:msA.v1:1r
`;

test('editedCodices: only a codex with a DSE record for a passage of the texts', () => {
  const rel = parseRelease(CEX);
  assert.deepEqual(editedCodices(rel).map(c => c.label), ['Venetus A manuscript']);
});

test('byBookTotal adds scholia, records and unknown scholia on the pages asked for', () => {
  const m = new Map([[1, [{ page: 'p1', scholia: 2, records: 1, unknownScholia: 3 }, { page: 'p2', scholia: 5, records: 0, unknownScholia: 0 }]], [2, [{ page: 'p1', scholia: 1, records: 0, unknownScholia: 0 }]]]);
  assert.equal(byBookTotal(m, new Set(['p1'])), 7);
  assert.equal(byBookTotal(m, new Set(['p1', 'p2'])), 12);
  assert.equal(byBookTotal(m, new Set()), 0);
});

test('errorsByMs: a row of counts for each edited codex', () => {
  const list = errorsByMs(parseRelease(CEX));
  assert.equal(list.length, 1);
  const m = list[0];
  assert.equal(m.urn, 'urn:cite2:hmt:msA.v1:');
  assert.equal(m.pages, 2);
  assert.equal(m.editedPages, 1, 'only folio 1r has a DSE record for a passage of the texts');
  for (const k of ['lightTable', 'charset', 'commentary', 'byBook']) assert.ok(Number.isInteger(m[k]) && m[k] >= 0, k);
});

const REAL = new URL('../scratch/hmt-current.cex', import.meta.url);
test('real release: the manuscripts with edited text, and counts that agree with the parts they are made of', { skip: !existsSync(REAL) }, () => {
  const rel = parseRelease(readFileSync(REAL, 'utf8'));
  const list = errorsByMs(rel);
  assert.ok(list.length >= 2);
  const labels = list.map(m => m.label);
  assert.ok(labels.some(l => /Venetus A/.test(l)) && labels.some(l => /Escorial Y/.test(l)));
  assert.ok(list.length < codices(rel).length, 'codices without edited text are not listed');
  const mp = new Map(momProblems(rel).map(c => [c.urn, c]));
  const ti = buildTextIndex(rel);
  for (const m of list) {
    const c = mp.get(m.urn);
    assert.equal(m.lightTable, c.total, m.label);
    assert.equal(m.charset, [...c.byPage.values()].reduce((t, p) => t + p.invalidChars, 0), m.label);
    const pages = new Set(c.pages.map(p => p.urn));
    assert.equal(m.commentary, commentaryTotal(rel, ti, pages), m.label);
    assert.ok(m.pages > 0 && m.editedPages > 0 && m.editedPages <= m.pages, m.label);
  }
});

test('real release: the light table total is the sum of the other three rows', { skip: !existsSync(REAL) }, () => {
  for (const m of errorsByMs(parseRelease(readFileSync(REAL, 'utf8')))) {
    assert.equal(m.lightTable, m.charset + m.commentary + m.byBook, m.label);
  }
});
