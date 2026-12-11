import test from 'node:test';
import assert from 'node:assert/strict';
import { diffPayload } from '../src/diff.ts';

const expect = { profile: { nickname: 'Sam' } };

test('omitted is not explicit null or an empty string', () => {
  assert.deepEqual(diffPayload(expect, { profile: {} }), [
    { pointer: '/profile/nickname', reason: 'missing', expected: 'string', actual: 'missing' }
  ]);
});
test('explicit null is not omitted', () => {
  assert.deepEqual(diffPayload(expect, { profile: { nickname: null } }), [
    { pointer: '/profile/nickname', reason: 'null', expected: 'string', actual: 'null' }
  ]);
});
test('empty string is not omitted or null', () => {
  assert.deepEqual(diffPayload(expect, { profile: { nickname: '' } }), [
    { pointer: '/profile/nickname', reason: 'empty-string', expected: 'string', actual: 'empty-string' }
  ]);
});
test('same data in a different object key order is equal', () => {
  assert.deepEqual(diffPayload({ n: 0, p: [null, '', false] }, { p: [null, '', false], n: -0 }), []);
});
test('ordinary scalar differences do not include either value', () => {
  assert.deepEqual(diffPayload({ n: 'PRIVATE-EXPECTED' }, { n: 'PRIVATE-ACTUAL' }), [
    { pointer: '/n', reason: 'value-mismatch', expected: 'string', actual: 'string' }
  ]);
});
test('classifies a number to string change at root', () => {
  assert.deepEqual(diffPayload(12, '12'), [
    { pointer: '', reason: 'type-mismatch', expected: 'number', actual: 'string' }
  ]);
});
test('tracks ordered arrays and includes missing/extra items', () => {
  assert.deepEqual(diffPayload({ x: [1, { a: 2 }, true], y: [] }, { x: [0, { a: 2 }], y: [3] }), [
    { pointer: '/x/0', reason: 'value-mismatch', expected: 'number', actual: 'number' },
    { pointer: '/x/2', reason: 'missing', expected: 'boolean', actual: 'missing' },
    { pointer: '/y/0', reason: 'unexpected', expected: 'missing', actual: 'number' }
  ]);
});
test('escapes JSON Pointer tokens', () => {
  assert.deepEqual(diffPayload({ 'a/b': { 'm~n': 1 } }, { 'a/b': {} })[0]?.pointer, '/a~1b/m~0n');
});
test('does not read inherited properties as if included in JSON', () => {
  const inherited = Object.create({ token: 'pretend' });
  assert.equal(diffPayload({ token: 'pretend' }, inherited)[0]?.reason, 'missing');
});
test('compares own special keys without prototypes interacting', () => {
  const before = JSON.parse('{"__proto__":{"bad":1},"constructor":false,"toString":1}');
  const after = JSON.parse('{"__proto__":{"bad":2},"constructor":false,"toString":1}');
  assert.equal(diffPayload(before, after)[0]?.pointer, '/__proto__/bad');
  assert.equal(Object.prototype.hasOwnProperty.call(Object.prototype, 'bad'), false);
});
test('false and zero remain ordinary truthy-independent values', () => {
  assert.equal(diffPayload({ x: null }, { x: false })[0]?.actual, 'boolean');
  assert.equal(diffPayload({ x: null }, { x: 0 })[0]?.actual, 'number');
});
test('empty object and empty array are different types', () => {
  assert.equal(diffPayload({}, [])[0]?.reason, 'type-mismatch');
});
