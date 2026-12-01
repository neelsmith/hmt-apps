import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codePieces } from '../src/code-spans.js';

test('a text without backticks is one plain piece', () => {
  assert.deepEqual(codePieces(['μῆνιν ἄειδε']), [[{ text: 'μῆνιν ἄειδε', code: false }]]);
  assert.deepEqual(codePieces(['']), [[]]);
});

test('paired backticks make code pieces and are dropped', () => {
  assert.deepEqual(codePieces(['a `b c` d']), [[{ text: 'a ', code: false }, { text: 'b c', code: true }, { text: ' d', code: false }]]);
  assert.deepEqual(codePieces(['`x``y`']), [[{ text: 'x', code: true }, { text: 'y', code: true }]]);
});

test('an unpaired last backtick stays literal', () => {
  assert.deepEqual(codePieces(['a `b` c ` d']), [[
    { text: 'a ', code: false }, { text: 'b', code: true }, { text: ' c ` d', code: false }]]);
  assert.deepEqual(codePieces(['one ` only']), [[{ text: 'one ` only', code: false }]]);
});

test('a span may run across text nodes', () => {
  assert.deepEqual(codePieces(['a `b ', 'c', ' d` e']), [
    [{ text: 'a ', code: false }, { text: 'b ', code: true }],
    [{ text: 'c', code: true }],
    [{ text: ' d', code: true }, { text: ' e', code: false }],
  ]);
});
