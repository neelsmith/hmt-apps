import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { parseRelease } from '../src/hmt-release.js';
import { checkTextCatalog, schemeDepth, refDepth } from '../src/text-catalog-check.js';

const A = 'urn:cts:greekLit:tlg0012.tlg001';
const CEX = `#!ctscatalog
urn|citationScheme|groupName|workTitle|versionLabel|exemplarLabel|online|language
${A}.msA:|book,line|Homeric poetry|Iliad|A||true|grc
${A}.msB:|book,line|Homeric poetry|Iliad|B||true|grc
${A}.e4:|book,line|Homeric poetry|Iliad|E4||false|grc
urn:cts:greekLit:tlg5026.msA.hmt:|book,scholion,part|Scholia|x|y||true|grc
#!ctsdata
${A}.msA.normalized:1.1|a
${A}.msA.normalized:1.2|b
${A}.msA.diplomatic:1.1.x|deeper
urn:cts:greekLit:tlg5026.msA.hmt.normalized:1.1.lemma|l
urn:cts:greekLit:tlg5026.msA.hmt.normalized:1.1.comment|c
urn:cts:greekLit:tlg5026.msA.hmt.normalized:1.2|short
${A}.msZ.normalized:1.1|nobody catalogs me
`;

test('schemeDepth and refDepth', () => {
  assert.equal(schemeDepth('book,line'), 2);
  assert.equal(schemeDepth('book, poem, line'), 3);
  assert.equal(schemeDepth(''), 0);
  assert.equal(refDepth('1.10.lemma'), 3);
  assert.equal(refDepth('1.title'), 2);
});

test('missing, uncataloged and depth findings', () => {
  const r = checkTextCatalog(parseRelease(CEX));
  assert.equal(r.entries, 4);
  assert.deepEqual(r.missing.map(m => [m.entry.urn, m.online]), [[`${A}.msB:`, true], [`${A}.e4:`, false]]);
  assert.deepEqual(r.uncataloged.map(t => [t.urn, t.passages]), [[`${A}.msZ.normalized:`, 1]]);
  assert.equal(r.depth.length, 2);
  const il = r.depth.find(d => d.entry.urn === `${A}.msA:`);
  assert.equal(il.expected, 2);
  assert.deepEqual(il.texts.map(t => t.urn), [`${A}.msA.diplomatic:`]);
  assert.deepEqual(il.texts[0].depths.map(d => [d.depth, d.count, d.examples]), [[3, 1, ['1.1.x']]]);
  const sch = r.depth.find(d => d.entry.urn === 'urn:cts:greekLit:tlg5026.msA.hmt:');
  assert.equal(sch.expected, 3);
  assert.deepEqual(sch.texts[0].depths.map(d => [d.depth, d.count, d.examples]), [[2, 1, ['1.2']], [3, 2, ['1.1.lemma', '1.1.comment']]]);
});

test('online: entries marked online with passages in the release', () => {
  const r = checkTextCatalog(parseRelease(CEX));
  assert.deepEqual(r.online.map(o => [o.entry.urn, o.passages]), [[`${A}.msA:`, 3], ['urn:cts:greekLit:tlg5026.msA.hmt:', 3]]);
  assert.deepEqual(r.online[0].texts.map(x => [x.urn, x.examples]), [[`${A}.msA.normalized:`, ['1.1', '1.2']], [`${A}.msA.diplomatic:`, ['1.1.x']]]);
});

test('an exemplar-level catalog entry matches its own text', () => {
  const r = checkTextCatalog(parseRelease(`#!ctscatalog
urn|citationScheme|groupName|workTitle|versionLabel|exemplarLabel|online|language
${A}.msA.normalized:|book,line|G|W|V|E|true|grc
#!ctsdata
${A}.msA.normalized:1.1|a
${A}.msA.diplomatic:1.1|a
`));
  assert.deepEqual(r.missing, []);
  assert.deepEqual(r.uncataloged.map(t => t.urn), [`${A}.msA.diplomatic:`]);
  assert.deepEqual(r.depth, []);
  assert.deepEqual(r.online.map(o => o.entry.urn), [`${A}.msA.normalized:`]);
});

test('real release: every text of the release is accounted for', { skip: !existsSync('scratch/hmt-2026o.cex') }, () => {
  const r = checkTextCatalog(parseRelease(readFileSync('scratch/hmt-2026o.cex', 'utf8')));
  assert.ok(r.entries > 0 && r.texts > 0);
  console.log('missing', r.missing.length, 'uncataloged', r.uncataloged.length, 'depth', r.depth.length);
});
