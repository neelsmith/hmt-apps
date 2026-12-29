import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { parseRelease } from '../src/hmt-release.js';
import { scholiaMissingByBook, scholiaMissingByPage, errorPagesByBook, unknownLinesByPage, bookOfRef, codexOfScholiaVersions, limitToCodex } from '../src/scholia-check.js';

const T = 'urn:cts:greekLit:tlg0012.tlg001';
const S = 'urn:cts:greekLit:tlg5026';
const CEX = `#!ctscatalog
urn|citationScheme|groupName|workTitle|versionLabel|exemplarLabel|online|language
${T}.msA:|book,line|Homeric poetry|Iliad|Version A||true|grc
${S}.msAint.hmt:|book,scholion|Scholia|Interior scholia|HMT edition||true|grc
#!datamodels
Collection|Model|Label|Description
urn:cite2:hmt:commentary.v1:all|urn:cite2:cite:datamodels.v1:commentarymodel|Commentary|x
#!ctsdata
${T}.msA.normalized:1.1|line one
${S}.msAint.hmt.normalized:1.10.lemma|lemma 10
${S}.msAint.hmt.normalized:1.10.comment|comment 10
${S}.msAint.hmt.diplomatic:1.10.comment|DIPL comment 10
${S}.msAint.hmt.normalized:1.11.lemma|lemma 11
${S}.msAint.hmt.normalized:2.5.comment|comment 2.5
${S}.msAint.hmt.normalized:3.7.comment|comment 3.7
${S}.msAint.hmt.normalized:3.8.comment|comment 3.8 (indexed)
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

test('bookOfRef', () => {
  assert.equal(bookOfRef('1.62'), 1);
  assert.equal(bookOfRef('24.1'), 24);
  assert.equal(bookOfRef('13.UNKNOWN'), 13);
  assert.equal(bookOfRef('UNKNOWN'), 0);
  assert.equal(bookOfRef('25.1'), 0);
  assert.equal(bookOfRef('0.1'), 0);
});

test('scholiaMissingByBook: scholia with no DSE record, by the book of the Iliad they comment on', () => {
  const r = scholiaMissingByBook(parseRelease(CEX));
  assert.equal(r.dse, true);
  assert.equal(r.commentary, true);
  assert.equal(r.versions, 1);
  assert.equal(r.passages, 7);
  assert.equal(r.missing, 6);   // 3.8 has a record
  const refs = b => r.books.find(x => x.book === b).scholia.map(s => s.ref);
  assert.deepEqual(refs(1), ['1.10', '2.5']);          // 1.10 comments on 1.62; 2.5 on 1.5 and 2.1
  assert.deepEqual(refs(2), ['2.5']);                  // listed under each book it comments on
  assert.deepEqual(refs(13), ['1.11']);                // 13.UNKNOWN is book 13
  assert.deepEqual(refs(3), []);                       // 3.8 is in the DSE
  assert.deepEqual(refs(0), ['3.7', '4.9', '5.1']);    // UNKNOWN, no entry, book 25
  assert.equal(r.books.length, 25);
  assert.equal(r.books[24].book, 0);
});

test('scholiaMissingByBook: texts of every exemplar; lemma and comment read as one scholion', () => {
  const r = scholiaMissingByBook(parseRelease(CEX));
  const s = r.books[0].scholia[0];
  assert.equal(s.urn, `${S}.msAint.hmt:1.10`);
  assert.deepEqual(s.comments, [`1.62`]);
  assert.match(s.text, /lemma 10/);
  assert.deepEqual(s.texts.map(t => t.exemplar).sort(), ['diplomatic', 'normalized']);
  assert.match(s.texts.find(t => t.exemplar === 'diplomatic').text, /DIPL comment 10/);
});

test('scholiaMissingByBook: a release without DSE or commentary', () => {
  const r = scholiaMissingByBook(parseRelease(CEX.split('#!citerelationset')[0]));
  assert.equal(r.dse, false);
  assert.equal(r.commentary, false);
  assert.equal(r.missing, 7);
  assert.equal(r.books.at(-1).book, 0);
  assert.equal(r.books.at(-1).scholia.length, 7);
});

const REAL = new URL('../scratch/hmt-current.cex', import.meta.url);
test('scholiaMissingByBook: the current release (if present)', { skip: !existsSync(REAL) }, () => {
  const r = scholiaMissingByBook(parseRelease(readFileSync(REAL, 'utf8')));
  assert.equal(r.books.filter(b => b.book > 0).length, 24);
  assert.ok(r.missing > 0);
  assert.ok(r.books.every(b => b.scholia.every(s => s.version.includes('tlg5026'))));
});

test('scholiaMissingByPage: grouped by the page the DSE gives the Iliad line commented on', () => {
  const r = scholiaMissingByPage(parseRelease(CEX));
  assert.equal(r.missing, 6);
  assert.equal(r.iliadLines, 4);   // DSE records for Iliad lines, whether or not the text has them
  assert.equal(r.unknown, 3);
  const pages = r.pages.map(p => [p.page, p.label, p.scholia.map(s => s.ref), p.unknown.map(u => u.ref)]);
  assert.deepEqual(pages, [
    ['urn:cite2:hmt:msA.v1:2v', '2v', ['2.5'], []],
    ['urn:cite2:hmt:msA.v1:7v', '7v', [], ['8.8']],
    ['urn:cite2:hmt:msA.v1:12r', '12r', ['1.10', '2.5'], ['9.9']],
    ['', 'no page', ['1.11', '3.7', '4.9', '5.1'], ['7.7']],
  ]);
  assert.equal(r.pages[1].unknown[0].records.length, 1);
  // an Iliad line the text lacks is not a scholion
  assert.equal(r.pages.flatMap(p => p.unknown).some(u => u.ref === '99.99'), false);
});

test('scholiaMissingByPage: no DSE or no commentary index', () => {
  const noDse = scholiaMissingByPage(parseRelease(CEX.replace(/urn:cite2:hmt:hmtdse\.v1:all/g, 'urn:cite2:hmt:other.v1:all')));
  assert.equal(noDse.dse, false);
  assert.equal(noDse.pages.length, 1);
  assert.equal(noDse.pages[0].page, '');
  assert.equal(noDse.pages[0].scholia.length, noDse.missing);
});

test('scholiaMissingByPage: the current release, if present', { skip: !existsSync(new URL('../scratch/hmt-current.cex', import.meta.url)) }, () => {
  const r = scholiaMissingByPage(parseRelease(readFileSync(new URL('../scratch/hmt-current.cex', import.meta.url), 'utf8')));
  const book = scholiaMissingByBook(parseRelease(readFileSync(new URL('../scratch/hmt-current.cex', import.meta.url), 'utf8')));
  assert.equal(r.missing, book.missing);
  assert.ok(r.pages.length > 1);
});

test('errorPagesByBook: pages with errors in each book of the Iliad', () => {
  const r = errorPagesByBook(parseRelease(CEX));
  // book 0 holds the record for line 99.99, which is in no book; books 8 and 9 have only DSE records for scholia the text lacks
  assert.deepEqual([...r.keys()].sort((a, b) => a - b), [0, 1, 2, 8, 9]);
  assert.deepEqual(r.get(0).map(p => [p.page, p.scholia, p.records, p.unknownScholia]), [['urn:cite2:hmt:msA.v1:12r', 0, 1, 0]]);
  assert.deepEqual([...unknownLinesByPage(parseRelease(CEX))], [['urn:cite2:hmt:msA.v1:12r', 3], ['urn:cite2:hmt:msA.v1:2v', 1]]);
  // book 1: scholia 1.10 (line 1.62) and 2.5 (line 1.5) on 12r, and the records for 1.62 and 1.5, which the text lacks
  assert.deepEqual(r.get(1).map(p => [p.page, p.label, p.scholia, p.records, p.unknownScholia]), [['urn:cite2:hmt:msA.v1:12r', '12r', 2, 2, 0]]);
  assert.deepEqual(r.get(2).map(p => [p.page, p.scholia, p.records, p.unknownScholia]), [['urn:cite2:hmt:msA.v1:2v', 1, 1, 0]]);
  // scholia 9.9 and 8.8 are not in the editions: a DSE record names each, so each is an error on its page, in the book of its own number
  assert.deepEqual(r.get(9).map(p => [p.page, p.scholia, p.records, p.unknownScholia]), [['urn:cite2:hmt:msA.v1:12r', 0, 0, 1]]);
  assert.deepEqual(r.get(8).map(p => [p.page, p.scholia, p.records, p.unknownScholia]), [['urn:cite2:hmt:msA.v1:7v', 0, 0, 1]]);
});

test('limitToCodex: the scholia of one manuscript; "all" is the check itself; the no-book entry goes if it is empty', () => {
  const a = { version: `${S}.msA.hmt:`, urn: `${S}.msA.hmt:1.1`, ref: '1.1' };
  const b = { version: `${S}.msB.hmt:`, urn: `${S}.msB.hmt:1.2`, ref: '1.2' };
  const check = { dse: true, commentary: true, versions: 2, passages: 10, missing: 3, books: [{ book: 1, scholia: [a, b] }, { book: 2, scholia: [b] }, { book: 0, scholia: [b] }] };
  const codexOf = new Map([[a.version, 'urn:cite2:hmt:msA.v1:'], [b.version, 'urn:cite2:hmt:msB.v1:']]);
  assert.equal(limitToCodex(check, '', codexOf), check);
  const onlyA = limitToCodex(/** @type {any} */ (check), 'urn:cite2:hmt:msA.v1:', codexOf);
  assert.deepEqual(onlyA.books.map(x => [x.book, x.scholia.length]), [[1, 1], [2, 0]]);
  assert.equal(onlyA.missing, 1);
  const onlyB = limitToCodex(/** @type {any} */ (check), 'urn:cite2:hmt:msB.v1:', codexOf);
  assert.deepEqual(onlyB.books.map(x => [x.book, x.scholia.length]), [[1, 1], [2, 1], [0, 1]]);
  assert.equal(onlyB.missing, 1);
});

test('codexOfScholiaVersions: the current release (if present): each version of scholia is in its codex', { skip: !existsSync(REAL) }, () => {
  const rel = parseRelease(readFileSync(REAL, 'utf8'));
  const m = codexOfScholiaVersions(rel);
  assert.equal(m.get(`${S}.msA.hmt:`), 'urn:cite2:hmt:msA.v1:');
  assert.equal(m.get(`${S}.msAint.hmt:`), 'urn:cite2:hmt:msA.v1:');
  assert.equal(m.get(`${S}.msB.hmt:`), 'urn:cite2:hmt:msB.v1:');
});
