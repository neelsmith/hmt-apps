import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { assembleArchive, validReleaseId, withoutComments, dseDataLines, findXml } from '../src/archive.js';
import { memorySource } from '../src/mom.js';
import { parseRelease } from '../src/hmt-release.js';

const ILIAD = `<TEI><text><body><div n="1">
 <l n="1"><persName n="urn:cite2:hmt:pers.v1:pers1">Ζεὺς</persName> <persName n="urn:cite2:hmt:pers.v1:pers2">Ζεὺς</persName> <rs type="ethnic" n="urn:cite2:hmt:place.v1:place9">Ἀχαιοὶ</rs></l>
 <l n="2">ἄλλος <placeName n="urn:cite2:hmt:place.v1:place3">Τροίη</placeName></l>
</div></body></text></TEI>`;
const SCHOLIA = `<TEI><text><group n="1"><text n="msA"><body>
<div n="1" type="scholion"><div n="lemma"><p>Ζεὺς</p></div><div n="ref"><p>urn:cts:greekLit:tlg0012.tlg001.msA:1.1</p></div><div n="comment"><p>τοῦ <persName n="urn:cite2:hmt:pers.v1:pers1">Διὸς</persName></p></div></div>
</body></text></group></text></TEI>`;
const ARISTO = `<TEI><text><body><ab n="1">ἦ τὸ <q>ἔφη</q> <ref>urn:cts:greekLit:tlg0012.tlg001:14.500</ref></ab></body></text></TEI>`;

const ARCHIVE = {
  'library/header.cex': '// a comment\n#!cexversion\n3.0.2\n\n#!citelibrary\nname|HMT RELEASE_ID\nurn|urn:cite2:hmt:release.RELEASE_ID:all\n',
  'datamodels/datamodels.cex': '#!datamodels\nCollection|Model|Label|Description\nurn:cite2:hmt:hmtdse.v1:all|urn:cite2:cite:datamodels.v1:dsemodel|d|d\n',
  'textconfigs/catalog.cex': '#!ctscatalog\nurn|citationScheme|groupName|workTitle|versionLabel|exemplarLabel|online|language\nurn:cts:greekLit:tlg0012.tlg001.msA:|book,line|H|Iliad|VA||true|grc\nurn:cts:greekLit:tlg5026.msA.hmt:|book,scholion,part|S|Scholia|HMT||true|grc\nurn:cts:hmt:aristonicus.signs.msA:|sentence|A|Signs|HMT||true|grc\n',
  'textconfigs/citation.cex': 'urn|file|citation|x|y|z\nurn:cts:greekLit:tlg0012.tlg001.msA:1|iliad/i1.xml|TEIDivLine|a|b|c\nurn:cts:greekLit:tlg5026.msA.hmt:1|scholia/s1.xml|TEIThreeDivsGrouped|a|b|c\nurn:cts:hmt:aristonicus.signs.msA:|other/aristonicus.xml|simpleAb|a|b|c\n',
  'tei-editions/iliad/i1.xml': ILIAD,
  'tei-editions/scholia/s1.xml': SCHOLIA,
  'tei-editions/other/aristonicus.xml': ARISTO,
  'dse-catalog/dse-header.cex': '#!citerelationset\nurn|urn:cite2:hmt:hmtdse.v1:all\nlabel|DSE\npassage|imageroi|surface\n',
  'dse-data/b.cex': '#!citerelationset\nurn|urn:cite2:hmt:dse.v1:msA_2\nlabel|x\npsg|img|surface\np2|i2@0.1,0.1,0.1,0.1|s2\n',
  'dse-data/a.cex': '#!citerelationset\nurn|urn:cite2:hmt:dse.v1:msA_1\nlabel|x\npsg|img|surface\np1|i1@0.1,0.1,0.1,0.1|s1\nbad|row|with|four\n',
  'codices/c2.cex': '#!citedata\nsequence|urn\n2|b\n',
  'codices/c1.cex': '#!citedata\nsequence|urn\n1|a\n',
  'codices/notes.txt': 'ignored',
  'images/i.cex': '#!citedata\nurn|caption\nimg|x\n',
  'headers/commentary.cex': '#!citerelationset\nurn|urn:cite2:hmt:commentary.v1:all\nlabel|Commentary\nscholion|iliad\n',
  'headers/personalnames.cex': '#!citerelationset\nurn|urn:cite2:hmt:persnameindex.v1:all\nlabel|Persons\npassage|name|type\n',
  'headers/placenames.cex': '#!citerelationset\nurn|urn:cite2:hmt:placenameindex.v1:all\nlabel|Places\npassage|name|type\n',
  'headers/ethnics.cex': '#!citerelationset\nurn|urn:cite2:hmt:ethnicgroupindex.v1:all\nlabel|Ethnics\npassage|name|type\n',
  'relations/r.cex': '#!citerelationset\nurn|urn:cite2:hmt:rel.v1:all\nlabel|R\na|b\nx|y\n',
};
const AUTH = {
  'catalog/catalog-data.cex': '// authlists\n#!citecollections\nURN|Description|Labelling property|Ordering property|License\nurn:cite2:hmt:pers.v1:|P|l||x\n',
  'data/astronomy.cex': '#!citedata\nurn|label\nastro|A\n',
  'data/citedworks.cex': '#!citedata\nurn|label\nwork|W\n',
  'data/hmtnames.cex': '#!citedata\nurn|label\npers1|Zeus\n',
  'data/hmtplaces.cex': '#!citedata\nurn|label\nplace3|Troy\n',
};

test('validReleaseId: four digits then letters, and for a release candidate -rc and digits', () => {
  for (const ok of ['2026a', '2025bc', '1999zzz', '2026h-rc1', '2026a-rc12']) assert.ok(validReleaseId(ok), ok);
  for (const bad of ['', '2026', '26a', 'a2026', '2026a1', '2026 a', '2026h-rc', '2026h-rc1a', '2026-rc1', '2026h-RC1', '2026h-rc1-rc2', '2026h-rc 1']) assert.ok(!validReleaseId(bad), bad);
});

test('withoutComments, dseDataLines and findXml', () => {
  assert.equal(withoutComments('// a\nb\n  // c\nd'), 'b\nd');
  assert.deepEqual(dseDataLines('#!citerelationset\nurn|u\nlabel|l\npsg|img|surface\na|b|c\n\n// x\nd|e|f\ng|h\n'), { rows: ['a|b|c', 'd|e|f'], bad: ['g|h'] });
  assert.deepEqual(dseDataLines('a|b|c\n').rows, ['a|b|c']);
  const paths = ['tei-editions/iliad/i1.xml', 'tei-editions/other/a.xml', 'x.xml'];
  assert.equal(findXml('iliad/i1.xml', paths), 'tei-editions/iliad/i1.xml');
  assert.equal(findXml('i1.xml', paths), 'tei-editions/iliad/i1.xml');
  assert.equal(findXml('x.xml', paths), 'x.xml');
  assert.equal(findXml('none.xml', paths), null);
});

test('assembleArchive: the 15 parts in order, and the release parses', async () => {
  const { cex, report } = await assembleArchive({ archive: memorySource(ARCHIVE), authlists: memorySource(AUTH), releaseId: '2026a', appVersion: '0.1.0' });
  assert.deepEqual(report.parts.map(p => p.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  assert.ok(cex.startsWith('// CEX representation of HMT archive.\n// - data release: 2026a\n// - assembled by archive.html version 0.1.0\n\n#!cexversion'));
  assert.ok(!cex.includes('// a comment') && !cex.includes('RELEASE_ID'));
  assert.ok(cex.includes('name|HMT 2026a'));
  // order of the blocks
  const at = s => { const i = cex.indexOf(s); assert.ok(i >= 0, s); return i; };
  const order = ['#!cexversion', '#!datamodels', 'diplomatic:1.1', 'normalized:1.1', '#!ctscatalog', 'urn|urn:cite2:hmt:hmtdse.v1:all', '#!citedata\nsequence|urn\n1|a', '#!citedata\nurn|caption', '#!citecollections', 'astro|A',
    'urn|urn:cite2:hmt:commentary.v1:all', 'urn|urn:cite2:hmt:persnameindex.v1:all', 'urn|urn:cite2:hmt:placenameindex.v1:all', 'urn|urn:cite2:hmt:ethnicgroupindex.v1:all', 'urn|urn:cite2:hmt:rel.v1:all'].map(at);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.ok(cex.indexOf('2|b') > cex.indexOf('1|a'));   // codices in file-name order
  assert.ok(!cex.includes('ignored'));
  const rel = parseRelease(cex);
  const dse = rel.relationSets().find(s => s.urn === 'urn:cite2:hmt:hmtdse.v1:all');
  assert.deepEqual(dse.rows.map(r => r.passage), ['p1', 'p2']);
  assert.deepEqual(report.names, { pers: 3, place: 1, ethnic: 1 });
  const pers = rel.relationSets().find(s => s.urn === 'urn:cite2:hmt:persnameindex.v1:all');
  assert.deepEqual(pers.rows.map(r => r.passage), [
    'urn:cts:greekLit:tlg0012.tlg001.msA:1.1@Ζεὺς[1]', 'urn:cts:greekLit:tlg0012.tlg001.msA:1.1@Ζεὺς[2]', 'urn:cts:greekLit:tlg5026.msA.hmt:1.1@Διὸς']);
  assert.deepEqual(pers.header, ['passage', 'name', 'type']);
  assert.deepEqual([...new Set(pers.rows.map(r => r.type))], ['person']);
  const plc = rel.relationSets().find(s => s.urn === 'urn:cite2:hmt:placenameindex.v1:all');
  assert.deepEqual(plc.rows.map(r => r.type), ['geographic']);
  const eth = rel.relationSets().find(s => s.urn === 'urn:cite2:hmt:ethnicgroupindex.v1:all');
  assert.deepEqual(eth.rows.map(r => r.type), ['ethnic']);
  assert.ok(!report.warnings.some(w => /passage\|name\|type/.test(w)));
  const com = rel.relationSets().find(s => s.urn === 'urn:cite2:hmt:commentary.v1:all');
  assert.deepEqual(com.rows.map(r => [r.scholion, r.iliad]), [['urn:cts:greekLit:tlg5026.msA.hmt:1.1', 'urn:cts:greekLit:tlg0012.tlg001.msA:1.1']]);
  assert.deepEqual(report.editions.filter(e => e.kind === 'normalized').map(e => [e.urn.replace('urn:cts:', ''), e.passages]),
    [['greekLit:tlg0012.tlg001.msA.normalized:', 2], ['greekLit:tlg5026.msA.hmt.normalized:', 2], ['hmt:aristonicus.signs.msA.normalized:', 1]]);
  const dips = cex.split('\n').filter(l => /^urn:cts:hmt:aristonicus\.signs\.msA\.diplomatic:/.test(l));
  assert.deepEqual(dips, ['urn:cts:hmt:aristonicus.signs.msA.diplomatic:1|ἦ τὸ ἔφη']);
  assert.ok(report.warnings.some(w => /dse-data\/a\.cex: 1 line without three values/.test(w)));
  assert.deepEqual(report.details[report.warnings.find(w => /dse-data\/a\.cex/.test(w))], ['bad|row|with|four']);
  assert.equal(rel.validate().filter(w => /do not have/.test(w)).length, 0);
});

test('assembleArchive: a bad release id and a missing file are errors that say what is wrong', async () => {
  await assert.rejects(assembleArchive({ archive: memorySource(ARCHIVE), authlists: memorySource(AUTH), releaseId: '26', appVersion: '0.1.0' }), /not a release id/);
  const { 'headers/ethnics.cex': _x, ...rest } = ARCHIVE;
  await assert.rejects(assembleArchive({ archive: memorySource(rest), authlists: memorySource(AUTH), releaseId: '2026a', appVersion: '0.1.0' }), /Could not read headers\/ethnics\.cex in archive/);
  const { 'data/hmtplaces.cex': _y, ...auth } = AUTH;
  await assert.rejects(assembleArchive({ archive: memorySource(ARCHIVE), authlists: memorySource(auth), releaseId: '2026a', appVersion: '0.1.0' }), /Could not read data\/hmtplaces\.cex in authlists/);
});

test('assembleArchive: each scansion file follows its own header, with a #!citedata label added; unpaired files are warned about', async () => {
  const hdr = n => `#!datamodels\nCollection|Model|Label|Description\nurn:cite2:hmt:${n}-scansion.v1:|||\n\n#!citecollections\nURN|Description|Labelling property|Ordering property|License\nurn:cite2:hmt:${n}-scansion.v1:|S|||x\n`;
  const files = {
    ...ARCHIVE,
    'scansion/msB.cex': 'urn|accepted|texturn\nurn:cite2:hmt:msB-scansion.v1:1|true|t1\n',
    'scansion/msA.cex': '#!citedata\nurn|accepted|texturn\nurn:cite2:hmt:msA-scansion.v1:1|true|t1\n',
    'scansion/orphan.cex': 'urn|x\n1|2\n',
    'scansion/headers/msA-header.cex': hdr('msA'),
    'scansion/headers/msB-headers.cex': hdr('msB'),          // -headers is accepted too
    'scansion/headers/lone-header.cex': hdr('lone'),
  };
  const { cex, report } = await assembleArchive({ archive: memorySource(files), authlists: memorySource(AUTH), releaseId: '2026a', appVersion: '0.1.0' });
  assert.deepEqual(report.parts.map(p => p.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
  assert.equal(report.parts[15].name, 'Scansions');
  const tail = cex.slice(cex.indexOf('urn:cite2:hmt:rel.v1:all'));
  const i = tail.indexOf('#!datamodels');
  assert.ok(i > 0, 'the scansions come after the relation sets');
  assert.equal(tail.slice(i), [
    '#!datamodels', 'Collection|Model|Label|Description', 'urn:cite2:hmt:msA-scansion.v1:|||', '',
    '#!citecollections', 'URN|Description|Labelling property|Ordering property|License', 'urn:cite2:hmt:msA-scansion.v1:|S|||x', '',
    '#!citedata', 'urn|accepted|texturn', 'urn:cite2:hmt:msA-scansion.v1:1|true|t1', '',      // msA first (file-name order); its own #!citedata label is not repeated
    '#!datamodels', 'Collection|Model|Label|Description', 'urn:cite2:hmt:msB-scansion.v1:|||', '',
    '#!citecollections', 'URN|Description|Labelling property|Ordering property|License', 'urn:cite2:hmt:msB-scansion.v1:|S|||x', '',
    '#!citedata', 'urn|accepted|texturn', 'urn:cite2:hmt:msB-scansion.v1:1|true|t1', '', ''].join('\n'));
  assert.ok(report.warnings.some(w => /scansion\/orphan\.cex: no scansion\/headers\/orphan-header\.cex \(or orphan-headers\.cex\); the file was left out/.test(w)));
  assert.ok(report.warnings.some(w => /scansion\/headers\/lone-header\.cex: no scansion\/lone\.cex/.test(w)));
  assert.ok(!cex.includes('orphan') && !cex.includes('lone-scansion'));
  assert.equal(parseRelease(cex).validate().filter(w => /do not have/.test(w)).length, 0);
});

test('assembleArchive: without a scansion directory there is no 16th part, only a warning', async () => {
  const { report } = await assembleArchive({ archive: memorySource(ARCHIVE), authlists: memorySource(AUTH), releaseId: '2026a', appVersion: '0.1.0' });
  assert.equal(report.parts.length, 15);
  assert.ok(report.warnings.some(w => /scansion\/: no CEX files found/.test(w)));
});

test('assembleArchive: a TEI XML file that cannot be read stops the build, naming the files', async () => {
  const input = a => ({ archive: a, authlists: memorySource(AUTH), releaseId: '2026a', appVersion: '0.1.0' });
  // the file is not in the folder
  const { 'tei-editions/iliad/i1.xml': _x, ...rest } = ARCHIVE;
  await assert.rejects(assembleArchive(input(memorySource(rest))), /Could not read 1 XML file that textconfigs\/citation\.cex names.*nothing was built.*i1\.xml/);
  // the file is there but reading it fails, as for a browser file that changed after the folder was chosen
  const src = memorySource(ARCHIVE);
  const failing = { ...src, read: async p => { if (/\.xml$/.test(p) && !/aristonicus/.test(p)) throw new Error('The requested file could not be read'); return src.read(p); } };
  await assert.rejects(assembleArchive(input(failing)), /Could not read 2 XML files.*could not be read/);
  // a file that can be read but is not well-formed is still a warning
  const { report } = await assembleArchive(input(memorySource({ ...ARCHIVE, 'tei-editions/iliad/i1.xml': '<TEI><oops></TEI>' })));
  assert.ok(report.warnings.some(w => /i1\.xml/.test(w)));
});

test('assembleArchive: each Venetus A collection file follows its own header, after the scansions', async () => {
  const hdr = n => `#!citecollections\nURN|Description|Labelling property|Ordering property|License\nurn:cite2:hmt:${n}.v1:|${n}|||x\n`;
  const files = {
    ...ARCHIVE,
    'scansion/msA.cex': 'urn|accepted\nurn:cite2:hmt:msA-scansion.v1:1|true\n',
    'scansion/headers/msA-header.cex': hdr('msA-scansion'),
    'venetusAcollections/similes.cex': '#!citedata\nurn|label\nurn:cite2:hmt:similes.v1:1|bee\n',
    'venetusAcollections/blocks.cex': 'urn|label\nurn:cite2:hmt:blocks.v1:1|b\n',
    'venetusAcollections/loose.cex': 'urn|x\n1|2\n',
    'venetusAcollections/headers/similes-header.cex': hdr('similes'),
    'venetusAcollections/headers/blocks-headers.cex': hdr('blocks'),
    'venetusAcollections/headers/lone-header.cex': hdr('lone'),
  };
  const { cex, report } = await assembleArchive({ archive: memorySource(files), authlists: memorySource(AUTH), releaseId: '2026a', appVersion: '0.1.0' });
  assert.deepEqual(report.parts.map(p => p.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17]);
  assert.equal(report.parts[16].name, 'Venetus A collections');
  assert.equal(report.venetusACollections, 2);
  const i = cex.indexOf('urn:cite2:hmt:blocks.v1:|blocks');
  assert.ok(i > cex.indexOf('urn:cite2:hmt:msA-scansion.v1:1|true'), 'after the scansions');
  assert.equal(cex.slice(cex.lastIndexOf('#!citecollections', i)), [   // blocks first (file-name order), header then data; similes' own #!citedata is not repeated
    '#!citecollections', 'URN|Description|Labelling property|Ordering property|License', 'urn:cite2:hmt:blocks.v1:|blocks|||x', '',
    '#!citedata', 'urn|label', 'urn:cite2:hmt:blocks.v1:1|b', '',
    '#!citecollections', 'URN|Description|Labelling property|Ordering property|License', 'urn:cite2:hmt:similes.v1:|similes|||x', '',
    '#!citedata', 'urn|label', 'urn:cite2:hmt:similes.v1:1|bee', '', ''].join('\n'));
  assert.ok(report.warnings.some(w => /venetusAcollections\/loose\.cex: no venetusAcollections\/headers\/loose-header\.cex/.test(w)));
  assert.ok(report.warnings.some(w => /venetusAcollections\/headers\/lone-header\.cex: no venetusAcollections\/lone\.cex/.test(w)));
  assert.ok(!cex.includes('loose') && !cex.includes('lone.v1'));
  // no directory: no 17th part, a warning
  const none = await assembleArchive({ archive: memorySource(ARCHIVE), authlists: memorySource(AUTH), releaseId: '2026a', appVersion: '0.1.0' });
  assert.equal(none.report.parts.length, 15);
  assert.ok(none.report.warnings.some(w => /venetusAcollections\/: no CEX files found/.test(w)));
});

test('assembleArchive: each quires file follows its own header, last', async () => {
  const hdr = n => `#!citecollections\nURN|Description|Labelling property|Ordering property|License\nurn:cite2:hmt:${n}.v1:|${n}|||x\n`;
  const files = {
    ...ARCHIVE,
    'venetusAcollections/similes.cex': 'urn|label\nurn:cite2:hmt:similes.v1:1|bee\n',
    'venetusAcollections/headers/similes-header.cex': hdr('similes'),
    'quires/vaquires.cex': 'sheet|gathertype\nurn:cite2:hmt:vaquires.v1:1.1|bifolio\n',
    'quires/headers/vaquires-headers.cex': hdr('vaquires'),     // -headers is accepted
    'quires/loose.cex': 'x|y\n1|2\n',
    'quires/headers/lone-header.cex': hdr('lone'),
  };
  const { cex, report } = await assembleArchive({ archive: memorySource(files), authlists: memorySource(AUTH), releaseId: '2026a', appVersion: '0.1.0' });
  assert.equal(report.parts.at(-1).n, 18);
  assert.equal(report.parts.at(-1).name, 'Quires');
  assert.equal(report.quires, 1);
  const i = cex.indexOf('urn:cite2:hmt:vaquires.v1:|vaquires');
  assert.ok(i > cex.indexOf('urn:cite2:hmt:similes.v1:1|bee'), 'after the Venetus A collections');
  assert.equal(cex.slice(cex.lastIndexOf('#!citecollections', i)), [
    '#!citecollections', 'URN|Description|Labelling property|Ordering property|License', 'urn:cite2:hmt:vaquires.v1:|vaquires|||x', '',
    '#!citedata', 'sheet|gathertype', 'urn:cite2:hmt:vaquires.v1:1.1|bifolio', '', ''].join('\n'));
  assert.ok(report.warnings.some(w => /quires\/loose\.cex: no quires\/headers\/loose-header\.cex/.test(w)));
  assert.ok(report.warnings.some(w => /quires\/headers\/lone-header\.cex: no quires\/lone\.cex/.test(w)));
  assert.ok(!cex.includes('lone.v1'));
  const none = await assembleArchive({ archive: memorySource(ARCHIVE), authlists: memorySource(AUTH), releaseId: '2026a', appVersion: '0.1.0' });
  assert.equal(none.report.quires, 0);
  assert.ok(none.report.warnings.some(w => /quires\/: no CEX files found/.test(w)));
});

test('assembleArchive warns when a name-index header file does not end in passage|name|type', async () => {
  const old = { ...ARCHIVE, 'headers/personalnames.cex': ARCHIVE['headers/personalnames.cex'].replace('passage|name|type', 'passage|person') };
  const { report } = await assembleArchive({ archive: memorySource(old), authlists: memorySource(AUTH), releaseId: '2026a', appVersion: '0.1.0' });
  assert.ok(report.warnings.some(w => /headers\/personalnames\.cex.*passage\|name\|type/.test(w)));
});
