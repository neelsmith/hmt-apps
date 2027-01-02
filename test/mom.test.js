import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseXml, decodeEntities, localName, childrenNamed } from '../src/xml-lite.js';
import {
  parseCitation, splitCtsUrn, catalogHasText, teiText, divLinePassages, divAbPassages, nameIndexRows, nameIndexBlock, teiTextWithNames, simpleAbPassages, divDivLinePassages, scholiaPassages, makeEditions, ctsDataBlock, cexNames,
  scholiaInventory, scholiaCommentary, commentaryBlocks, hasSourceBackTick, assembleRelease, mergeRelationSets, namesInListing, webSource, folderSource, memorySource,
} from '../src/mom.js';
import { parseRelease } from '../src/hmt-release.js';
import { codices } from '../src/codices.js';

test('parseXml: elements, attributes, text, entities, comments, CDATA, prolog', () => {
  const root = parseXml(`<?xml version="1.0"?>
<?xml-model href="x"?>
<!DOCTYPE TEI [ <!ENTITY a "b"> ]>
<TEI xmlns="http://www.tei-c.org/ns/1.0"><!-- note -->
  <p n='1' m="a&amp;b
c">x &lt; y &#x3b1;&#945; <![CDATA[<raw>]]><br/></p></TEI>`);
  assert.equal(root.name, 'TEI');
  const p = childrenNamed(root, 'p')[0];
  assert.deepEqual(p.attrs, { n: '1', m: 'a&b\nc' });
  assert.deepEqual(p.children.filter(c => typeof c === 'string').join(''), 'x < y αα <raw>');
  assert.equal(localName({ name: 'tei:p', attrs: {}, children: [] }), 'p');
  assert.equal(decodeEntities('&amp;lt; &unknown; &#x110000;'), '&lt; &unknown; &#x110000;');
});

test('parseXml reports malformed documents with a line number', () => {
  assert.throws(() => parseXml('<a>\n<b></a>'), /line 2.*does not match/);
  assert.throws(() => parseXml('<a>'), /never closed/);
  assert.throws(() => parseXml('<a/><b/>'), /more than one root/);
  assert.throws(() => parseXml('text'), /outside the root|no root/);
  assert.throws(() => parseXml('<a b=c/>'), /bad attribute/);
});

const el = xml => parseXml(`<x>${xml}</x>`);

test('teiText: waw in backticks, choice by edition in either order, white space collapsed', () => {
  assert.equal(teiText(el('δια τοῦ <rs type="waw">κ</rs>: ξεινοδόκος'), 'diplomatic'), 'δια τοῦ `κ`: ξεινοδόκος');
  assert.equal(teiText(el('<rs type="ethnic" n="u">Ἀχαιοὶ</rs>.'), 'normalized'), 'Ἀχαιοὶ.');
  const c = '<choice><abbr>ἐφέροντ</abbr><expan>ἐφέροντο</expan></choice> a <choice><corr>x</corr><sic>y</sic></choice> <choice><reg>R</reg><orig>O</orig></choice>';
  assert.equal(teiText(el(c), 'diplomatic'), 'ἐφέροντ a y O');
  assert.equal(teiText(el(c), 'normalized'), 'ἐφέροντο a x R');
  assert.equal(teiText(el('<choice>\n <expan>E</expan>\n <abbr>A</abbr>\n</choice>'), 'diplomatic'), 'A');   // order does not matter
  assert.equal(teiText(el('  a\n   <q> b </q>\n c  '), 'diplomatic'), 'a b c');
  assert.equal(teiText(el('<p>a</p><p>b</p>'), 'diplomatic'), 'a b');
  assert.equal(teiText(el('<p>ἐν <title><ref type="urn" n="u">Ὀδυσσείᾳ</ref></title> καί</p>'), 'normalized'), 'ἐν καί');   // `ref` content is left out
  assert.equal(teiText(el('<cit><ref type="urn">urn:cts:x:1.1</ref><q>λόγος</q></cit>'), 'diplomatic'), 'λόγος');
  assert.equal(teiText(el('<rs type="waw">a<ref>X</ref>b</rs>'), 'normalized'), '`ab`');
  assert.equal(teiText(el('<rs type="waw"> <choice><abbr>A</abbr><expan>E</expan></choice> </rs>'), 'normalized'), '`E`');
});

const ILIAD = `<TEI><teiHeader><fileDesc>header text</fileDesc></teiHeader><text><body>
<div n="23">
 <l n="1">ὡς οἱ μὲν στενάχοντο κατα πτόλιν: αὐτὰρ <rs
            type="ethnic" n="urn:cite2:hmt:place.v1:place96">Ἀχαιοὶ</rs>.</l>
 <l n="2">ἐπειδὴ <choice><orig>νῆάς</orig><reg>νῆας</reg></choice> τε</l>
 <l n="3"></l>
</div><div n="24"><l n="1">other book</l></div></body></text></TEI>`;
const SCHOLIA = `<TEI><text><group n="23">
<text n="msA"><body>
<div n="102" type="scholion">
  <div n="lemma"><p>νῆάς τε</p></div>
  <div n="ref"><p>urn:cts:greekLit:tlg0012.tlg001.msA:23.2</p></div>
  <div n="comment"><p>τὸν τόπον ἐνταῦθα <rs type="waw">κ</rs> <choice><abbr>τῶν</abbr><expan>τῶν νηῶν</expan></choice> λέγει</p></div>
</div></body></text>
<text n="msAint"><body><div n="7" type="scholion"><div n="lemma"><p>int</p></div><div n="comment"><p>int comment</p></div></div></body></text>
</group><group n="24"><text n="msA"><body><div n="1" type="scholion"><div n="lemma"><p>b24</p></div></div></body></text></group></text></TEI>`;

const PROCLUS = `<TEI xmlns="http://www.tei-c.org/ns/1.0"><text><body>
<div n="Homer"><ab n="title">‡ Πρόκλου</ab><ab n="1">ἐπῶν <choice><sic>α</sic><corr>β</corr></choice></ab><ab>no n</ab></div>
<div n="Cycle"><ab n="1">κύκλος</ab></div><div><ab n="9">no div n</ab></div></body></text></TEI>`;
const ARISTO = `<TEI xmlns="http://www.tei-c.org/ns/1.0"><text><body>
<ab n="1"><gap/> ἦ τὸ <q>ἔφη</q>.</ab>
<ab n="2"><cit><q>πέφραδε</q><ref>urn:cts:greekLit:tlg0012.tlg001:14.500</ref></cit> text</ab><ab>no n</ab>
</body></text></TEI>`;

test('teiTextWithNames: the names of an element with the text they hold and where it starts', () => {
  const t = teiTextWithNames(el('a <persName n="urn:cite2:hmt:pers.v1:pers1"> Διὸς </persName> b <rs type="ethnic" n="e1">Ἀχαιοὶ</rs> <rs type="x" n="no">x</rs> <persName>no n</persName>'), 'diplomatic');
  assert.equal(t.text, 'a Διὸς b Ἀχαιοὶ x no n');
  assert.deepEqual(t.names.map(n => [n.kind, n.id, n.form, n.start]), [['pers', 'urn:cite2:hmt:pers.v1:pers1', 'Διὸς', 2], ['ethnic', 'e1', 'Ἀχαιοὶ', 9]]);
  assert.equal(teiText(el('a <persName n="p">Διὸς</persName>'), 'diplomatic'), 'a Διὸς');
});

test('nameIndexRows: passage@form, with [n] when the string occurs more than once; scholia as one text; id as written', () => {
  const xml = `<TEI><text><body><div n="1">
    <l n="1"><persName n="urn:cite2:hmt:pers.v1:pers1">Ζεὺς</persName> καὶ <persName n="urn:cite2:hmt:pers.v1:pers2">Ζεὺς</persName> <placeName n="urn:cite2:hmt:place.v1:place3">Τροίη</placeName></l>
    <l n="2"><rs type="ethnic" n="urn:cite2:hmt:place.v1:place9">Ἀχαιοὶ</rs> Ζεὺς ἄλλος</l>
  </div></body></text></TEI>`;
  const { rows, warnings } = nameIndexRows({ urn: 'urn:cts:greekLit:tlg0012.tlg001.msA:1', file: 'i.xml', scheme: 'TEIDivLine' }, parseXml(xml));
  assert.deepEqual(rows.pers, [
    'urn:cts:greekLit:tlg0012.tlg001.msA:1.1@Ζεὺς[1]|urn:cite2:hmt:pers.v1:pers1',
    'urn:cts:greekLit:tlg0012.tlg001.msA:1.1@Ζεὺς[2]|urn:cite2:hmt:pers.v1:pers2']);
  assert.deepEqual(rows.place, ['urn:cts:greekLit:tlg0012.tlg001.msA:1.1@Τροίη|urn:cite2:hmt:place.v1:place3']);
  assert.deepEqual(rows.ethnic, ['urn:cts:greekLit:tlg0012.tlg001.msA:1.2@Ἀχαιοὶ|urn:cite2:hmt:place.v1:place9']);
  assert.deepEqual(warnings, []);
  const sch = `<TEI><text><group n="1"><text n="msA"><body><div n="5" type="scholion">
    <div n="lemma"><p><persName n="urn:cite2:hmt:pers.v1:pers1">Διὸς</persName></p></div><div n="ref"><p>urn:cts:greekLit:tlg0012.tlg001.msA:1.1</p></div>
    <div n="comment"><p>τοῦ <persName n="urn:cite2:hmt:pers.v1:pers1">Διὸς</persName> <persName n="old">Ἥρα</persName></p></div></div></body></text></group></text></TEI>`;
  const s2 = nameIndexRows({ urn: 'urn:cts:greekLit:tlg5026.msA.hmt:1', file: 's.xml', scheme: 'TEIThreeDivsGrouped' }, parseXml(sch));
  assert.deepEqual(s2.rows.pers, [
    'urn:cts:greekLit:tlg5026.msA.hmt:1.5@Διὸς[1]|urn:cite2:hmt:pers.v1:pers1',
    'urn:cts:greekLit:tlg5026.msA.hmt:1.5@Διὸς[2]|urn:cite2:hmt:pers.v1:pers1',
    'urn:cts:greekLit:tlg5026.msA.hmt:1.5@Ἥρα|old']);
  assert.equal(s2.warnings.length, 1);
  assert.deepEqual(s2.details[s2.warnings[0]], ['urn:cts:greekLit:tlg5026.msA.hmt:1.5@Ἥρα|old'], 'the warning unfolds to the rows with an n that is not a CITE2 URN');
  assert.match(nameIndexBlock('place', ['a|b']), /^#!datamodels\n.*placenameindex\.v1:all\|urn:cite2:cite:datamodels\.v1:namedentityindexmodel\|.*\n\n#!citerelationset\nurn\|urn:cite2:hmt:placenameindex\.v1:all\nlabel\|.*\npassage\|name\|type\na\|b\|geographic\n/s);
});

test('assembleRelease adds the name indexes made from the XML, as relation sets that parse', async () => {
  const named = ILIAD.replace('<rs\n            type="ethnic" n="urn:cite2:hmt:place.v1:place96">Ἀχαιοὶ</rs>', '<rs type="ethnic" n="urn:cite2:hmt:place.v1:place96">Ἀχαιοὶ</rs>');
  const { cex, report } = await assembleRelease(memorySource({ ...FILES, 'editions/i.xml': named }));
  assert.equal(report.names.ethnic, 1);
  const rel = parseRelease(cex);
  const idx = rel.relationSets().find(x => x.urn === 'urn:cite2:hmt:ethnicgroupindex.v1:all');
  assert.deepEqual(idx.rows.map(r => [r.passage, r.name, r.type]), [['urn:cts:greekLit:tlg0012.tlg001.msA:23.1@Ἀχαιοὶ', 'urn:cite2:hmt:place.v1:place96', 'ethnic']]);
});

test('divAbPassages and simpleAbPassages: the two tiers of div/ab, the single tier of ab', () => {
  assert.deepEqual(divAbPassages(parseXml(PROCLUS), '').map(p => p.ref), ['Homer.title', 'Homer.1', 'Cycle.1']);
  assert.deepEqual(divAbPassages(parseXml(PROCLUS), 'Cycle').map(p => p.ref), ['Cycle.1']);
  assert.deepEqual(simpleAbPassages(parseXml(ARISTO), '').map(p => p.ref), ['1', '2']);
  assert.deepEqual(simpleAbPassages(parseXml(ARISTO), '2').map(p => p.ref), ['2']);
});

test('makeEditions: `_`, `^` and `+` are dropped from the normalized edition and kept in the diplomatic', () => {
  const xml = ILIAD.replace('κατα πτόλιν', 'κατα_ πτ^όλιν +');
  const { editions } = makeEditions({ urn: 'urn:cts:greekLit:tlg0012.tlg001.msA:23', file: 'i.xml', scheme: 'TEIDivLine' }, parseXml(xml));
  const by = Object.fromEntries(editions.map(e => [e.kind, e.passages[0].text]));
  assert.match(by.diplomatic, /κατα_ πτ\^όλιν \+/);
  assert.match(by.normalized, /κατα πτόλιν /);
  assert.ok(!/[_^+]/.test(by.normalized));
});

test('makeEditions: the omission bracket U+2E0C is dropped from the normalized edition and kept in the diplomatic', () => {
  const xml = ILIAD.replace('κατα πτόλιν', 'κατα \u2E0Cπτόλιν');
  const { editions } = makeEditions({ urn: 'urn:cts:greekLit:tlg0012.tlg001.msA:23', file: 'i.xml', scheme: 'TEIDivLine' }, parseXml(xml));
  const by = Object.fromEntries(editions.map(e => [e.kind, e.passages[0].text]));
  assert.ok(by.diplomatic.includes('\u2E0C'));
  assert.ok(!by.normalized.includes('\u2E0C'));
});

test('makeEditions: TEIDivAb and simpleAb texts, with the content of ref left out', () => {
  const a = makeEditions({ urn: 'urn:cts:greekLit:tlg4036.tlg023.va:', file: 'p.xml', scheme: 'TEIDivAb' }, parseXml(PROCLUS));
  assert.deepEqual(a.editions.map(e => e.urn), ['urn:cts:greekLit:tlg4036.tlg023.va.diplomatic:', 'urn:cts:greekLit:tlg4036.tlg023.va.normalized:']);
  assert.deepEqual(a.editions[0].passages.map(p => [p.ref, p.text]), [['Homer.title', '‡ Πρόκλου'], ['Homer.1', 'ἐπῶν α'], ['Cycle.1', 'κύκλος']]);
  assert.equal(a.editions[1].passages[1].text, 'ἐπῶν β');
  const b = makeEditions({ urn: 'urn:cts:hmt:aristonicus.signs.msA:', file: 'a.xml', scheme: 'simpleAb' }, parseXml(ARISTO));
  assert.equal(b.editions[0].urn, 'urn:cts:hmt:aristonicus.signs.msA.diplomatic:');
  assert.deepEqual(b.editions[0].passages.map(p => [p.ref, p.text]), [['1', 'ἦ τὸ ἔφη.'], ['2', 'πέφραδε text']]);
  assert.equal(ctsDataBlock(b.editions[0]).split('\n')[1], 'urn:cts:hmt:aristonicus.signs.msA.diplomatic:1|ἦ τὸ ἔφη.');
});

test('divLinePassages: lines cited book.line, one book if given', () => {
  const root = parseXml(ILIAD);
  assert.deepEqual(divLinePassages(root, '23').map(p => p.ref), ['23.1', '23.2', '23.3']);
  assert.deepEqual(divLinePassages(root, '').map(p => p.ref), ['23.1', '23.2', '23.3', '24.1']);
  assert.deepEqual(divLinePassages(root, '22'), []);
});

test('scholiaPassages: lemma and comment of the text with the work id, never the ref', () => {
  const root = parseXml(SCHOLIA);
  assert.deepEqual(scholiaPassages(root, 'msA', '23').map(p => p.ref), ['23.102.lemma', '23.102.comment']);
  assert.deepEqual(scholiaPassages(root, 'msAint', '23').map(p => p.ref), ['23.7.lemma', '23.7.comment']);
  assert.deepEqual(scholiaPassages(root, 'msA', '').map(p => p.ref), ['23.102.lemma', '23.102.comment', '24.1.lemma']);
  assert.deepEqual(scholiaPassages(root, 'msAext', '23'), []);
});

test('splitCtsUrn', () => {
  assert.deepEqual(splitCtsUrn('urn:cts:greekLit:tlg5026.msAint.hmt:23'), { version: 'urn:cts:greekLit:tlg5026.msAint.hmt:', work: 'msAint', passage: '23' });
  assert.deepEqual(splitCtsUrn('urn:cts:greekLit:tlg0012.tlg001.msA:'), { version: 'urn:cts:greekLit:tlg0012.tlg001.msA:', work: 'tlg001', passage: '' });
});

test('parseCitation reads urn|file|citation and warns about bad lines', () => {
  const { rows, warnings } = parseCitation(`urn|file|citation


// c
urn:cts:greekLit:tlg0012.tlg001.msA:23|editions/i.xml|TEIDivLine
bad line
not-a-urn|f|x
`);
  assert.deepEqual(rows, [{ urn: 'urn:cts:greekLit:tlg0012.tlg001.msA:23', file: 'editions/i.xml', scheme: 'TEIDivLine' }]);
  assert.equal(warnings.length, 2);
});

test('makeEditions: a warning about passages carries the passages, by the warning text', () => {
  const { warnings, details } = makeEditions({ urn: 'urn:cts:greekLit:tlg0012.tlg001.msA:23', file: 'i.xml', scheme: 'TEIDivLine' }, parseXml(ILIAD));
  const w = warnings.find(x => x.includes('no text left out'));
  assert.ok(w);
  assert.deepEqual(details[w], ['urn:cts:greekLit:tlg0012.tlg001.msA:23.3']);
});

test('makeEditions: an empty scholion lemma is left out without a warning, an empty comment is warned about', () => {
  const xml = `<TEI><text><group n="23"><text n="msA"><body>
<div n="1" type="scholion"><div n="lemma"><p> </p></div><div n="ref"><p>urn:cts:greekLit:tlg0012.tlg001.msA:23.1</p></div><div n="comment"><p>x</p></div></div>
<div n="2" type="scholion"><div n="lemma"><p>y</p></div><div n="ref"><p>urn:cts:greekLit:tlg0012.tlg001.msA:23.2</p></div><div n="comment"></div></div>
</body></text></group></text></TEI>`;
  const { editions, warnings, details } = makeEditions({ urn: 'urn:cts:greekLit:tlg5026.msA.hmt:23', file: 's.xml', scheme: 'TEIThreeDivsGrouped' }, parseXml(xml));
  const w = warnings.filter(x => x.includes('no text left out'));
  assert.equal(w.length, 1);
  assert.deepEqual(details[w[0]], ['urn:cts:greekLit:tlg5026.msA.hmt:23.2.comment']);
  assert.deepEqual(editions[0].passages.map(p => p.ref), ['23.1.comment', '23.2.lemma']);
});

test('a back tick in the XML source is warned about (it is only valid in a release, as the mark of rs type="waw")', () => {
  assert.ok(hasSourceBackTick(el('a <rs type="waw">b`c</rs>')));
  assert.ok(!hasSourceBackTick(el('δια τοῦ <rs type="waw">κ</rs>')));
  const xml = ILIAD.replace('κατα πτόλιν', 'κατα `πτόλιν');
  const { warnings } = makeEditions({ urn: 'urn:cts:greekLit:tlg0012.tlg001.msA:23', file: 'i.xml', scheme: 'TEIDivLine' }, parseXml(xml));
  assert.equal(warnings.filter(w => w.includes('back tick')).length, 1);
  assert.match(warnings.find(w => w.includes('back tick')), /1 passage with a back tick .* \(23\.1\)/);
});

test('makeEditions: URNs of the exemplars, only the cited book, the ctsdata block', () => {
  const row = { urn: 'urn:cts:greekLit:tlg0012.tlg001.msA:23', file: 'i.xml', scheme: 'TEIDivLine' };
  const { editions, warnings } = makeEditions(row, parseXml(ILIAD));
  assert.deepEqual(editions.map(e => e.urn), ['urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:', 'urn:cts:greekLit:tlg0012.tlg001.msA.normalized:']);
  assert.equal(ctsDataBlock(editions[0]), `#!ctsdata
urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:23.1|ὡς οἱ μὲν στενάχοντο κατα πτόλιν: αὐτὰρ Ἀχαιοὶ.
urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:23.2|ἐπειδὴ νῆάς τε
`);
  assert.match(ctsDataBlock(editions[1]), /normalized:23\.2\|ἐπειδὴ νῆας τε/);
  assert.deepEqual(warnings, ['urn:cts:greekLit:tlg0012.tlg001.msA:23: 1 passage with no text left out']);
  const s = makeEditions({ urn: 'urn:cts:greekLit:tlg5026.msA.hmt:23', file: 's.xml', scheme: 'TEIThreeDivsGrouped' }, parseXml(SCHOLIA));
  assert.match(ctsDataBlock(s.editions[0]), /tlg5026\.msA\.hmt\.diplomatic:23\.102\.comment\|τὸν τόπον ἐνταῦθα `κ` τῶν λέγει/);
  assert.match(ctsDataBlock(s.editions[1]), /tlg5026\.msA\.hmt\.normalized:23\.102\.comment\|τὸν τόπον ἐνταῦθα `κ` τῶν νηῶν λέγει/);
});

test('makeEditions warns about duplicate references and a bar in the text', () => {
  const x = parseXml('<TEI><text><body><div n="1"><l n="1">a|b</l><l n="1">dup</l></div></body></text></TEI>');
  const { editions, warnings } = makeEditions({ urn: 'urn:cts:a:b.c.d:1', file: 'f.xml', scheme: 'TEIDivLine' }, x);
  assert.equal(editions[0].passages.length, 1);
  assert.equal(editions[0].passages[0].text, 'a b');
  assert.equal(warnings.length, 2);
});

const FILES = {
  'header/1.second.cex': '#!cexversion\n3.0.1\n',
  'header/0.first.cex': '#!citelibrary\nname|Test\nurn|urn:cite2:x:y:all\nlicense|CC',
  'header/.DS_Store': 'x',
  'dse/a.cex': '#!citerelationset\nurn|urn:cite2:hmt:dse.v1:a\nlabel|DSE\npsg|img|surface\n',
  'codices-catalog/c.cex': '// catalog\n#!datamodels\nCollection|Model|Label|Description\nurn:cite2:hmt:msA.v1:|urn:cite2:hmt:datamodels.v1:codexmodel|M|d\n#!citecollections\nURN|Description|Labelling property|Ordering property|License\nurn:cite2:hmt:msA.v1:|Venetus A|urn:cite2:hmt:msA.v1.label:|urn:cite2:hmt:msA.v1.sequence:|CC\n',
  'codices-data/d.cex': '#!citedata\nsequence|urn|rv|label|image\n1|urn:cite2:hmt:msA.v1:1r|recto|folio 1, recto|urn:cite2:hmt:vaimg.2017a:A\n2|urn:cite2:hmt:msA.v1:1v|verso|folio 1, verso|urn:cite2:hmt:vaimg.2017a:B\n',
  'images/i.cex': '#!citecollections\nURN|Description|Labelling property|Ordering property|License\nurn:cite2:hmt:vaimg.2017a:|Images||\n',
  'textconfigs/catalog.cex': '#!ctscatalog\nurn|citationScheme|groupName|workTitle|versionLabel|exemplarLabel|online|language\nurn:cts:greekLit:tlg0012.tlg001.msA:|book,line|Homeric poetry|Iliad|Venetus A||true|grc\nurn:cts:greekLit:tlg5026.msA.hmt:|book,scholion,part|Iliadic scholia|Main|HMT||true|grc\n',
  'textconfigs/citation.cex': 'urn|file|citation\nurn:cts:greekLit:tlg0012.tlg001.msA:23|editions/i.xml|TEIDivLine\nurn:cts:greekLit:tlg5026.msA.hmt:23|editions/s.xml|TEIThreeDivsGrouped\nurn:cts:greekLit:tlg5026.msAim.hmt:23|editions/s.xml|TEIThreeDivsGrouped\nurn:cts:greekLit:tlg9999.x.y:1|editions/missing.xml|TEIDivLine\nurn:cts:greekLit:tlg0012.tlg001.msA:23|editions/i.xml|Other\n',
  'editions/i.xml': ILIAD,
  'editions/s.xml': SCHOLIA,
};

test('assembleRelease: cat in order, then ctsdata blocks; the result parses like a release', async () => {
  const { cex, report } = await assembleRelease(memorySource(FILES));
  assert.deepEqual(report.files.map(f => f.path), [
    'header/0.first.cex', 'header/1.second.cex', 'dse/a.cex', 'codices-catalog/c.cex', 'codices-data/d.cex', 'images/i.cex', 'textconfigs/catalog.cex']);
  assert.deepEqual(report.editions.map(e => [e.urn.replace('urn:cts:greekLit:', ''), e.passages]), [
    ['tlg0012.tlg001.msA.diplomatic:', 2], ['tlg0012.tlg001.msA.normalized:', 2],
    ['tlg5026.msA.hmt.diplomatic:', 2], ['tlg5026.msA.hmt.normalized:', 2],
    ['tlg5026.msAim.hmt.diplomatic:', 0], ['tlg5026.msAim.hmt.normalized:', 0],
  ]);
  assert.ok(report.warnings.some(w => /msAim.*no passages/.test(w)));
  assert.ok(report.warnings.some(w => /missing\.xml/.test(w)));
  assert.ok(report.warnings.some(w => /unknown citation scheme "Other"/.test(w)));
  assert.ok(report.warnings.some(w => /tlg9999.*not in textconfigs\/catalog/.test(w)));
  const rel = parseRelease(cex);
  assert.equal(rel.library.name, 'Test');
  assert.equal(rel.cexVersion, '3.0.1');
  const texts = rel.ctsData();
  assert.equal(texts.filter(t => t.urn.includes('.diplomatic:')).length, 4);
  assert.equal(texts.length, 8);
  const cs = codices(rel);
  assert.equal(cs.length, 1);
  assert.deepEqual(cs[0].pages.map(p => p.id), ['1r', '1v']);
  assert.equal(cs[0].label, 'Venetus A');
});

test('mergeRelationSets: blocks of one relation set become one; other blocks are untouched', () => {
  const cex = `// head
#!cexversion
3.0.2

#!citerelationset
urn|urn:cite2:hmt:hmtdse.v1:all
label|DSE
passage|imageroi|surface
a|b|c
// comment
a2|b2|c2

#!citerelationset
urn|urn:cite2:hmt:other.v1:x
label|other
a|b
r1|r2

#!citerelationset
urn|urn:cite2:hmt:hmtdse.v1:all
label|DSE, again
passage|imageroi|surface
a3|b3|c3

#!citerelationset
urn|urn:cite2:hmt:other.v1:x
label|other
different|header
r3|r4

#!ctscatalog
urn|x
`;
  const { text, merged, warnings } = mergeRelationSets(cex);
  assert.deepEqual(merged, [{ urn: 'urn:cite2:hmt:hmtdse.v1:all', blocks: 2 }]);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /different headers/);
  const sets = parseRelease(text).relationSets();
  assert.equal(sets.length, 3);
  assert.deepEqual(sets[0].rows.map(r => r.passage), ['a', 'a2', 'a3']);
  assert.equal(sets[1].rows.length, 1);
  assert.equal(mergeRelationSets('#!cexversion\n3\n').text, '#!cexversion\n3\n');
});

test('assembleRelease merges the DSE files that share a relation set', async () => {
  const dse = (rows) => `#!citerelationset\nurn|urn:cite2:hmt:hmtdse.v1:all\nlabel|DSE\npassage|imageroi|surface\n${rows}\n`;
  const f = { ...FILES, 'dse/a.cex': dse('p1|i1@0.1,0.1,0.1,0.1|s1'), 'dse/b.cex': dse('p2|i2@0.1,0.1,0.1,0.1|s2') };
  const { cex, report } = await assembleRelease(memorySource(f));
  assert.deepEqual(report.merged, [{ urn: 'urn:cite2:hmt:hmtdse.v1:all', blocks: 2 }]);
  const sets = parseRelease(cex).relationSets().filter(s => s.urn === 'urn:cite2:hmt:hmtdse.v1:all');
  assert.equal(sets.length, 1);
  assert.deepEqual(sets[0].rows.map(r => r.passage), ['p1', 'p2']);
});

test('assembleRelease: dse/dse-header.cex comes first and the other DSE files are rows catted onto it', async () => {
  const { 'dse/a.cex': _drop, ...rest } = FILES;
  const f = {
    ...rest,
    'dse/dse-header.cex': '#!citerelationset\nurn|urn:cite2:hmt:hmtdse.v1:all\nlabel|DSE\npassage|imageroi|surface\n',
    'dse/dse-a.cex': 'p1|i1@0.1,0.1,0.1,0.1|s1\np2|i2@0.1,0.1,0.1,0.1|s2\n',
    'dse/aaa-b.cex': 'p3|i3@0.1,0.1,0.1,0.1|s3',     // sorts before dse-header.cex, still goes after it
  };
  const { cex, report } = await assembleRelease(memorySource(f));
  assert.deepEqual(report.files.map(x => x.path).filter(x => x.startsWith('dse/')), ['dse/dse-header.cex', 'dse/aaa-b.cex', 'dse/dse-a.cex']);
  assert.deepEqual(report.merged, []);
  const rel = parseRelease(cex);
  const sets = rel.relationSets().filter(x => x.urn === 'urn:cite2:hmt:hmtdse.v1:all');
  assert.equal(sets.length, 1);
  assert.deepEqual(sets[0].rows.map(r => r.passage), ['p3', 'p1', 'p2']);
  assert.deepEqual(rel.validate().filter(w => w.startsWith('citerelationset') && w.includes('do not have')), []);
});

test('assembleRelease fails clearly without the text configuration', async () => {
  const f = { ...FILES }; delete f['textconfigs/citation.cex'];
  await assert.rejects(assembleRelease(memorySource(f)), /Could not read textconfigs\/citation\.cex/);
  const g = { ...FILES }; delete g['textconfigs/catalog.cex'];
  await assert.rejects(assembleRelease(memorySource(g)), /Could not read textconfigs\/catalog\.cex/);
});

test('cexNames: only .cex files, in order with numbers as numbers', () => {
  assert.deepEqual(cexNames(['10.b.cex', '2.a.cex', '.DS_Store', 'x.txt', '1.z.CEX']), ['1.z.CEX', '2.a.cex', '10.b.cex']);
});

test('namesInListing finds the file links of a directory listing page', () => {
  const html = '<a href="../">Parent</a><a href="0.library%2Bdata.cex">a</a><a href="b.cex?x=1">b</a><a href="sub/">d</a><a href="/abs.cex">x</a><a href="https://e.org/f.cex">y</a><a href="b.cex">dup</a>';
  assert.deepEqual(namesInListing(html), ['0.library+data.cex', 'b.cex']);
});

test('webSource lists from listing pages and reads files', async () => {
  const seen = [];
  const fetcher = async url => {
    seen.push(url);
    if (url.endsWith('/header/')) return { ok: true, status: 200, text: async () => '<a href="a.cex">a</a>' };
    if (url.endsWith('/header/a.cex')) return { ok: true, status: 200, text: async () => 'DATA' };
    return { ok: false, status: 404, text: async () => '' };
  };
  const s = webSource('http://h/repo/', fetcher);
  assert.deepEqual(await s.list('header'), ['a.cex']);
  assert.deepEqual(await s.list('nodir'), []);
  assert.equal(await s.read('header/a.cex'), 'DATA');
  await assert.rejects(s.read('x/y.cex'), /HTTP 404/);
  assert.equal(seen[0], 'http://h/repo/header/');
});

test('folderSource drops the folder name and lists a directory', async () => {
  const f = (p, t) => ({ webkitRelativePath: p, name: p.split('/').pop(), text: async () => t });
  const s = folderSource([f('va23-rev/header/a.cex', 'A'), f('va23-rev/header/b.cex', 'B'), f('va23-rev/dse/c.cex', 'C'), f('va23-rev/textconfigs/catalog.cex', 'K')]);
  assert.deepEqual((await s.list('header')).sort(), ['a.cex', 'b.cex']);
  assert.deepEqual(await s.list('editions'), []);
  assert.equal(await s.read('textconfigs/catalog.cex'), 'K');
  await assert.rejects(s.read('nope.cex'), /not in the folder/);
});

// With the real repository: VA23_REV=/path/to/va23-rev npm test
const REPO = process.env.VA23_REV;
test('the real repository assembles into a release with a codex and its pages', { skip: !REPO || !existsSync(REPO) }, async () => {
  const source = {
    async list(dir) { try { return readdirSync(join(REPO, dir)); } catch { return []; } },
    async read(path) { return readFileSync(join(REPO, path), 'utf8'); },
  };
  const { cex, report } = await assembleRelease(source);
  const rel = parseRelease(cex);
  const cs = codices(rel);
  assert.equal(cs.length >= 1, true);
  assert.equal(rel.ctsData().length > 1000, true);
  assert.equal(report.editions.length, 12);
});

test('scholiaCommentary: each scholion (not its lemma or comment) is indexed to the URN in its ref', () => {
  const row = { urn: 'urn:cts:greekLit:tlg5026.msA.hmt:23', file: 's.xml', scheme: 'TEIThreeDivsGrouped' };
  const { pairs, warnings } = scholiaCommentary(row, parseXml(SCHOLIA));
  assert.deepEqual(pairs, [{ scholion: 'urn:cts:greekLit:tlg5026.msA.hmt:23.102', iliad: 'urn:cts:greekLit:tlg0012.tlg001.msA:23.2' }]);
  assert.deepEqual(warnings, []);
  // all books: the scholion of book 24 has no ref
  const all = scholiaCommentary({ ...row, urn: 'urn:cts:greekLit:tlg5026.msA.hmt:' }, parseXml(SCHOLIA));
  assert.equal(all.pairs.length, 1);
  assert.match(all.warnings[0], /1 scholion with no ref/);
  // several URNs, a range, an UNKNOWN passage, trailing punctuation, a ref with no URN, a repeated URN
  const x = parseXml(`<TEI><text><group n="1"><text n="msA"><body>
<div n="1" type="scholion"><div n="ref"><p>urn:cts:greekLit:tlg0012.tlg001.msA:1.1-1.5, urn:cts:greekLit:tlg0012.tlg001.msA:1.9.</p></div></div>
<div n="2" type="scholion"><div n="ref"><p>urn:cts:greekLit:tlg0012.tlg001.msA:13.UNKNOWN</p></div></div>
<div n="3" type="scholion"><div n="ref"><p>UNKNOWN</p></div></div>
<div n="4" type="scholion"><div n="ref"><p>urn:cts:greekLit:tlg0012.tlg001.msA:2.2 urn:cts:greekLit:tlg0012.tlg001.msA:2.2</p></div></div>
</body></text></group></text></TEI>`);
  const r = scholiaCommentary({ ...row, urn: 'urn:cts:greekLit:tlg5026.msA.hmt:' }, x);
  assert.deepEqual(r.pairs.map(p => `${p.scholion.split(':').pop()} ${p.iliad.split(':').pop()}`), ['1.1 1.1-1.5', '1.1 1.9', '1.2 13.UNKNOWN', '1.4 2.2']);
  assert.match(r.warnings[0], /1 scholion whose ref has no CTS URN/);
});

test('assembleRelease: the index of scholia to Iliad passages is built from the refs and read as a commentary index', async () => {
  const { cex, report } = await assembleRelease(memorySource(FILES));
  assert.deepEqual(report.commentary, { scholia: 1, records: 1, files: 1 });
  const rel = parseRelease(cex);
  const set = rel.relationSets().find(r => r.urn === 'urn:cite2:hmt:commentary.v1:all');
  assert.deepEqual(set.rows.map(r => [r.scholion, r.iliad]), [['urn:cts:greekLit:tlg5026.msA.hmt:23.102', 'urn:cts:greekLit:tlg0012.tlg001.msA:23.2']]);
  assert.ok(rel.dataModels().some(m => m.collection === 'urn:cite2:hmt:commentary.v1:all' && m.model === 'urn:cite2:cite:datamodels.v1:commentarymodel'));
  // a repository that already has this relation set and its model: nothing is added
  const had = { ...FILES, 'dse/a.cex': FILES['dse/a.cex'] + '#!datamodels\nCollection|Model|Label|Description\nurn:cite2:hmt:commentary.v1:all|urn:cite2:cite:datamodels.v1:commentarymodel|C|d\n#!citerelationset\nurn|urn:cite2:hmt:commentary.v1:all\nlabel|C\nscholion|iliad\nx|y\n' };
  const again = await assembleRelease(memorySource(had));
  assert.equal(again.report.commentary, null);
  assert.ok(again.report.warnings.some(w => /already have this relation set/.test(w)));
  assert.equal(parseRelease(again.cex).relationSets().filter(r => r.urn === 'urn:cite2:hmt:commentary.v1:all').length, 1);
  assert.match(commentaryBlocks([{ scholion: 'a', iliad: 'b' }], false), /^#!citerelationset/);
});

test('divDivLinePassages and head titles: book.poem.line, and a head with an n is cited', () => {
  const xml = '<TEI><text><body><div n="9" type="book"><div n="387" type="poem"><head n="title">Titulus</head><l n="1">a</l><l n="2">b</l></div><div n="385"><l n="1">c</l><l>nolabel</l></div></div><div n="10"><div n="1"><l n="1">d</l></div></div></body></text></TEI>';
  assert.deepEqual(divDivLinePassages(parseXml(xml), '').map(p => p.ref), ['9.387.title', '9.387.1', '9.387.2', '9.385.1', '10.1.1']);
  assert.deepEqual(divDivLinePassages(parseXml(xml), '9').map(p => p.ref), ['9.387.title', '9.387.1', '9.387.2', '9.385.1']);
  const made = makeEditions({ urn: 'urn:cts:greekLit:tlg7000.tlg001.msA:', file: 'a.xml', scheme: 'TEIDivDivLine' }, parseXml(xml));
  assert.equal(made.editions.length, 2);
  assert.equal(made.editions[0].passages.length, 5);
  const iliad = '<TEI><text><body><div n="1"><head n="title">ἰλιάδος</head><l n="1">x</l></div></body></text></TEI>';
  assert.deepEqual(divLinePassages(parseXml(iliad), '').map(p => p.ref), ['1.title', '1.1']);
});

test('divDivLinePassages: the passage of the citation URN picks an outer div (9) or an inner one (9.387)', () => {
  const xml = '<TEI><text><body><div n="9" type="book"><div n="385" type="poem"><l n="1">a</l><l n="2">b</l></div><div n="387" type="poem"><head n="title">T</head><l n="1">c</l></div></div><div n="10"><div n="387"><l n="1">d</l></div></div></body></text></TEI>';
  const root = parseXml(xml);
  assert.deepEqual(divDivLinePassages(root, '9.387').map(p => p.ref), ['9.387.title', '9.387.1']);
  assert.deepEqual(divDivLinePassages(root, '9.385').map(p => p.ref), ['9.385.1', '9.385.2']);
  assert.deepEqual(divDivLinePassages(root, '10.387').map(p => p.ref), ['10.387.1']);
  assert.deepEqual(divDivLinePassages(root, '9.999'), []);
  assert.equal(divDivLinePassages(root, '9').length, 4);
  // two citation rows for the two poems make the two editions, each its own passages
  const one = makeEditions({ urn: 'urn:cts:greekLit:tlg7000.tlg001.msA:9.387', file: 'a.xml', scheme: 'TEIDivDivLine' }, root);
  assert.deepEqual(one.warnings, []);
  assert.deepEqual(one.editions[0].passages.map(p => p.ref), ['9.387.title', '9.387.1']);
});

test('catalogHasText: a catalog line names a version, or a poem of it', () => {
  const v = new Set(['urn:cts:greekLit:tlg0012.tlg001.msA:']);
  assert.equal(catalogHasText(v, 'urn:cts:greekLit:tlg0012.tlg001.msA:1'), true);
  assert.equal(catalogHasText(v, 'urn:cts:greekLit:tlg0012.tlg001.msB:1'), false);
  const a = new Set(['urn:cts:greekLit:tlg7000.tlg001.msA:9.387']);
  assert.equal(catalogHasText(a, 'urn:cts:greekLit:tlg7000.tlg001.msA:9.387'), true);
  assert.equal(catalogHasText(a, 'urn:cts:greekLit:tlg7000.tlg001.msA:9'), true);
  assert.equal(catalogHasText(a, 'urn:cts:greekLit:tlg7000.tlg001.msB:9'), false);
});

test('scholia that are not found: the warning says what the file holds (a text n or a group n that does not match the URN)', () => {
  const root = parseXml('<TEI><text><group n="4"><text n="msA"><div n="subscription" type="scholion"><div n="lemma"/><div n="ref"><p>x</p></div><div n="comment"><p>a comment</p></div></div></text></group></text></TEI>');
  assert.equal(scholiaInventory(root), 'group n="4" with text n="msA"');
  const row = { urn: 'urn:cts:greekLit:tlg5026.msAmeta.hmt:1', file: 'scholia/meta.xml', scheme: 'TEIThreeDivsGrouped' };
  const r = makeEditions(row, root);
  assert.deepEqual(r.editions.map(e => e.passages.length), [0, 0]);
  assert.match(r.warnings[0], /no passages found in scholia\/meta\.xml \(looked for text n="msAmeta" in group n="1"; the file has group n="4" with text n="msA"\)/);
  // the group and the text that the file has are found
  assert.equal(makeEditions({ ...row, urn: 'urn:cts:greekLit:tlg5026.msA.hmt:4' }, root).editions[0].passages.length, 1);
});
