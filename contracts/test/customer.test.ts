import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filler, setup, usd } from './helpers.js';

test('a customer opens their own entry and nobody else can', async () => {
  const s = await setup();
  await s.post([s.dan.account.address], [usd(500)]);
  const [entry] = await s.solvent.read.historyOf([s.dan.account.address]);
  assert.equal(await s.open(entry.balance, s.dan.account.address), usd(500));
  await assert.rejects(s.open(entry.balance, s.bob.account.address));
  await assert.rejects(s.open(entry.balance, s.operator.account.address));
});

test('an omitted customer sees an empty history without decrypting anything', async () => {
  const s = await setup();
  await s.post([s.bob.account.address], [usd(300)]);
  assert.equal((await s.solvent.read.historyOf([s.dan.account.address])).length, 0);
});

test('a temporary short-change stays readable after the entry is restored', async () => {
  const s = await setup();
  const dan = s.dan.account.address;
  await s.deposit(usd(100));
  await s.post([dan], [usd(0)]);
  await s.publish();
  await s.post([dan], [usd(500)]);
  await s.publish();

  const history = await s.solvent.read.historyOf([dan]);
  const [first, second] = await s.solvent.read.attestations();
  assert.equal(first.solvent, true);
  assert.equal(second.solvent, false);
  const countedAtFirst = history.filter((e) => e.version <= first.version).at(-1)!;
  assert.equal(await s.open(countedAtFirst.balance, dan), 0n);
});

test('a full batch of updates fits the per-transaction FHE limit', async () => {
  const s = await setup();
  const max = Number(await s.solvent.read.MAX_BATCH());
  const customers = Array.from({ length: max }, (_, i) => filler(i));
  const values = customers.map(() => usd(1));
  await s.post(customers, values);
  await s.post(customers, values);
  await s.deposit(usd(max));
  await s.publish();
  assert.equal(await s.solvent.read.status(), 1);
});

test('a batch above the limit is refused', async () => {
  const s = await setup();
  const max = Number(await s.solvent.read.MAX_BATCH());
  const customers = Array.from({ length: max + 1 }, (_, i) => filler(i));
  await assert.rejects(s.post(customers, customers.map(() => 1n)), /BadBatch/);
});

test('the board can list who is in the books, once each', async () => {
  const s = await setup();
  await s.post([s.dan.account.address, s.bob.account.address], [usd(500), usd(300)]);
  await s.post([s.dan.account.address], [usd(400)]);
  assert.equal((await s.solvent.read.customers()).length, 2);
});
