import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setup, usd } from './helpers.js';

const UNVERIFIED = 0;
const SOLVENT = 1;
const INSOLVENT = 2;

test('a new ledger is unverified', async () => {
  const s = await setup();
  assert.equal(await s.solvent.read.status(), UNVERIFIED);
});

test('books covered by the reserve attest as solvent', async () => {
  const s = await setup();
  await s.deposit(usd(1000));
  await s.post([s.dan.account.address, s.bob.account.address], [usd(500), usd(300)]);
  assert.equal(await s.solvent.read.status(), UNVERIFIED);
  await s.publish();
  assert.equal(await s.solvent.read.status(), SOLVENT);
});

test('withdrawing reserve unverifies at once, then attests insolvent', async () => {
  const s = await setup();
  await s.deposit(usd(1000));
  await s.post([s.dan.account.address], [usd(500)]);
  await s.publish();
  await s.withdraw(usd(900));
  assert.equal(await s.solvent.read.status(), UNVERIFIED);
  await s.publish();
  assert.equal(await s.solvent.read.status(), INSOLVENT);
});

test('a maximal fake entry cannot wrap the total back under the reserve', async () => {
  const s = await setup();
  await s.deposit(usd(1000));
  await s.post([s.dan.account.address, s.bob.account.address], [usd(500), 2n ** 64n - 1n]);
  await s.publish();
  assert.equal(await s.solvent.read.status(), INSOLVENT);
});

test('an updated entry replaces the old one in the total', async () => {
  const s = await setup();
  await s.deposit(usd(1000));
  await s.post([s.dan.account.address], [usd(900)]);
  await s.post([s.dan.account.address], [usd(950)]);
  await s.publish();
  assert.equal(await s.solvent.read.status(), SOLVENT);
});

test('an old proof cannot be replayed after the books change', async () => {
  const s = await setup();
  await s.deposit(usd(1000));
  await s.post([s.dan.account.address], [usd(500)]);
  const old = await s.answer();
  await s.withdraw(usd(900));
  await assert.rejects(s.solvent.write.finalize([old.solvent, old.proof]));
});

test('a proof for "no" cannot publish "yes"', async () => {
  const s = await setup();
  await s.post([s.dan.account.address], [usd(500)]);
  const a = await s.answer();
  assert.equal(a.solvent, false);
  await assert.rejects(s.solvent.write.finalize([true, a.proof]));
});

test('each version is attested once', async () => {
  const s = await setup();
  await s.deposit(usd(1000));
  await s.publish();
  const a = await s.answer();
  await assert.rejects(s.solvent.write.finalize([a.solvent, a.proof]), /NothingToAttest/);
});

test('only the operator changes the books or the reserve', async () => {
  const s = await setup();
  await assert.rejects(s.solvent.write.depositReserve([1n], { account: s.dan.account }), /NotOperator/);
  await assert.rejects(s.solvent.write.withdrawReserve([1n], { account: s.dan.account }), /NotOperator/);
  await assert.rejects(s.solvent.write.setBalances([[], [], '0x'], { account: s.dan.account }), /NotOperator/);
});
