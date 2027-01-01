import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePattern, tokenPattern, tokensWithPattern, MAX_SYLLABLES } from '../src/meter-search.js';

test('parsePattern reads long and short marks', () => {
  assert.deepEqual(parsePattern('-u'), { pattern: '-u' });
  assert.deepEqual(parsePattern(' – U ⏑ ¯ _ '), { pattern: '-uu--' });
  assert.ok('error' in parsePattern(''));
  assert.ok('error' in parsePattern('-ux'));
  assert.match(/** @type {any} */ (parsePattern('-a')).error, /“a”/);
  assert.ok('error' in parsePattern('-'.repeat(MAX_SYLLABLES + 1)));
});

// a line's quantities are given, not computed from the words
const line = {
  quantities: ['-', 'u', '-', '-', 'u', 'u', '-', '-', 'u', 'u', '-', 'u', 'u', '-', '-', 'u', 'x'],
  tokens: [
    { text: 'Μῆνιν', first: 0, last: 1 },
    { text: 'ἄειδε', first: 3, last: 5 },
    { text: 'Ἀχιλῆος', first: 13, last: 16 },
    { text: 'x', first: 16, last: 16 },
  ],
};
test('tokenPattern: anceps counts as long', () => {
  assert.equal(tokenPattern(line, line.tokens[0]), '-u');
  assert.equal(tokenPattern(line, line.tokens[2]), '--u-');
  assert.equal(tokenPattern(line, line.tokens[3]), '-');
});
test('tokensWithPattern matches a whole token by its scanned syllables', () => {
  assert.deepEqual(tokensWithPattern(line, '-u').map(t => t.text), ['Μῆνιν']);
  assert.deepEqual(tokensWithPattern(line, '-').map(t => t.text), ['x']);
  assert.deepEqual(tokensWithPattern(line, '--u-').map(t => t.text), ['Ἀχιλῆος']);
  assert.deepEqual(tokensWithPattern(line, '-uu').map(t => t.text), ['ἄειδε']);
  assert.deepEqual(tokensWithPattern(line, 'uu'), []);
});
test('an unscanned quantity never matches', () => {
  assert.equal(tokenPattern({ quantities: ['?'], tokens: [] }, { first: 0, last: 0 }), '?');
  assert.deepEqual(tokensWithPattern({ quantities: ['?'], tokens: [{ first: 0, last: 0 }] }, '-'), []);
});
