// End to end on a fresh deployment: cover the books, drain the reserve, and let the customer check their entry.
import assert from 'node:assert/strict';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import type { Hex } from 'viem';
import { artifact, connect, deploy, fund, operatorAccount, post, publicClient, publish, send, usd } from './lib.ts';

const op = connect(operatorAccount());
// The customer only signs a decryption permit, so a fresh unfunded key is enough.
const dan = connect(privateKeyToAccount(generatePrivateKey()));

const d = await deploy(op);
await fund(op, d, usd(1000));
await post(op, d.solvent, [[dan.account.address, usd(500)]]);
assert.equal(await publish(op, d.solvent), true);

await send(op, d.solvent, artifact('Solvent').abi, 'withdrawReserve', [usd(900)]);
assert.equal(await publish(op, d.solvent), false);

const history = (await publicClient.readContract({
  address: d.solvent,
  abi: artifact('Solvent').abi,
  functionName: 'historyOf',
  args: [dan.account.address],
})) as ReadonlyArray<{ balance: Hex }>;
const handle = history[0]!.balance;
await dan.sdk.permits.grantPermit([d.solvent]);
const started = Date.now();
const clear = await dan.sdk.decryption.decryptValues([{ encryptedValue: handle, contractAddress: d.solvent }]);
console.log(`user decrypt ${Date.now() - started} ms`);
assert.equal(clear[handle], usd(500));

console.log('SMOKE PASS');
op.sdk.terminate();
dan.sdk.terminate();
process.exit(0);
