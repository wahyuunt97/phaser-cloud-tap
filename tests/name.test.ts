import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NAME_PATTERN } from '../shared/protocol.ts';

test('names can be longer than three characters and contain spaces', () => {
  for (const name of ['W', 'ABC', 'CLOUD 9', 'NINE LIVES 4', 'ABCDEFGHIJKL']) assert.ok(NAME_PATTERN.test(name), name);
});

test('names are 1 to 12 capital letters, digits or spaces', () => {
  for (const name of ['', 'ABCDEFGHIJKLM', 'abc', 'A-B', 'A_B', ' ']) assert.ok(!NAME_PATTERN.test(name), JSON.stringify(name));
});
