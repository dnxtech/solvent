// Fills the deployed books for the demo: DAN_ADDRESS plus a few filler customers, fully covered.
import { readFileSync } from 'node:fs';
import { getAddress, pad, toHex, type Address } from 'viem';
import { connect, fund, operatorAccount, post, publish, usd } from './lib.ts';

const d = JSON.parse(readFileSync(new URL('../web/src/deployment.json', import.meta.url), 'utf8')) as {
  token: Address;
  solvent: Address;
};
const dan = process.env.DAN_ADDRESS;
if (!dan) throw new Error('Set DAN_ADDRESS in ../.env (the wallet that plays the customer)');

const op = connect(operatorAccount());
const fillers = [1, 2, 3, 4].map((i) => getAddress(pad(toHex(0xc0ffee00 + i), { size: 20 })));
await fund(op, d, usd(15_000));
await post(op, d.solvent, [
  [getAddress(dan), usd(500)],
  ...fillers.map((a, i) => [a, usd(1000 * (i + 1))] as const),
]);
console.log('solvent:', await publish(op, d.solvent));
op.sdk.terminate();
process.exit(0);
