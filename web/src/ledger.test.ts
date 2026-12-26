import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countedEntry, formatUsd, parseRows, parseUsd } from './ledger.ts';

const history = [
  { version: 2n, balance: '0xaa' as const },
  { version: 5n, balance: '0xbb' as const },
  { version: 5n, balance: '0xcc' as const },
];

test('the counted entry is the last one written at or before the version', () => {
  assert.equal(countedEntry(history, 1n), undefined);
  assert.equal(countedEntry(history, 4n)?.balance, '0xaa');
  assert.equal(countedEntry(history, 5n)?.balance, '0xcc');
  assert.equal(countedEntry(history, 9n)?.balance, '0xcc');
});

test('amounts round-trip in 6 decimals', () => {
  assert.equal(parseUsd('500'), 500_000_000n);
  assert.equal(parseUsd('0.5'), 500_000n);
  assert.equal(formatUsd(1_234_500_000n), '1,234.50');
  assert.throws(() => parseUsd('-1'));
  assert.throws(() => parseUsd('1e9'));
});

test('rows are batched to the contract limit', () => {
  const line = `0x${'11'.repeat(20)}, 1`;
  assert.deepEqual(parseRows(Array(9).fill(line).join('\n')).map((b) => b.length), [8, 1]);
  assert.throws(() => parseRows(''));
  assert.throws(() => parseRows('dan, 5'));
});
