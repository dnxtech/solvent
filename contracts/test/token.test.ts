import assert from 'node:assert/strict';
import { test } from 'node:test';
import { network } from 'hardhat';

test('MockUSD mints, and transferFrom spends the allowance', async () => {
  const { viem } = await network.connect();
  const [alice, bob] = await viem.getWalletClients();
  const token = await viem.deployContract('MockUSD');
  await token.write.mint([alice.account.address, 100n]);
  await token.write.approve([bob.account.address, 60n]);
  await token.write.transferFrom([alice.account.address, bob.account.address, 60n], { account: bob.account });
  assert.equal(await token.read.balanceOf([bob.account.address]), 60n);
  await assert.rejects(token.write.transferFrom([alice.account.address, bob.account.address, 1n], { account: bob.account }));
});
