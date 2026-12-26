import { readFileSync } from 'node:fs';
import { createPublicClient, createWalletClient, http, type Abi, type Account, type Address, type Hex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { bscTestnet } from 'viem/chains';
import { ZamaSDK } from '@zama-fhe/sdk';
import { createConfig } from '@zama-fhe/sdk/viem';
import { bscTestnet as fheBscTestnet } from '@zama-fhe/sdk/chains';
import { node } from '@zama-fhe/sdk/node';

export const chain = bscTestnet;
const rpcUrl = process.env.RPC_URL ?? 'https://bsc-testnet-rpc.publicnode.com';
export const publicClient = createPublicClient({ chain, transport: http(rpcUrl) });

export function operatorAccount(): Account {
  const key = process.env.DEPLOYER_PK;
  if (!key) throw new Error('Set DEPLOYER_PK in ../.env (a throwaway BSC testnet key)');
  return privateKeyToAccount(key as Hex);
}

export function connect(account: Account) {
  const walletClient = createWalletClient({ account, chain, transport: http(rpcUrl) });
  const fheChain = { ...fheBscTestnet, network: rpcUrl };
  const sdk = new ZamaSDK(
    createConfig({ chains: [fheChain], publicClient, walletClient, relayers: { [fheChain.id]: node() } }),
  );
  return { account, walletClient, sdk };
}

export function artifact(name: 'Solvent' | 'MockUSD'): { abi: Abi; bytecode: Hex } {
  const path = new URL(`../contracts/artifacts/contracts/${name}.sol/${name}.json`, import.meta.url);
  return JSON.parse(readFileSync(path, 'utf8')) as { abi: Abi; bytecode: Hex };
}

export type Operator = ReturnType<typeof connect>;

export async function send(op: Operator, address: Address, abi: Abi, functionName: string, args: readonly unknown[]) {
  const hash = await op.walletClient.writeContract({ address, abi, functionName, args, chain, account: op.account });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw new Error(`${functionName} reverted: ${hash}`);
  console.log(`${functionName}  tx ${hash}`);
  return receipt;
}

async function deployOne(op: Operator, name: 'Solvent' | 'MockUSD', args: readonly unknown[]) {
  const { abi, bytecode } = artifact(name);
  const hash = await op.walletClient.deployContract({ abi, bytecode, args, chain, account: op.account });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (!receipt.contractAddress) throw new Error(`${name} was not deployed: ${hash}`);
  console.log(`${name} at ${receipt.contractAddress}`);
  return { address: receipt.contractAddress, block: receipt.blockNumber };
}

export async function deploy(op: Operator) {
  const token = await deployOne(op, 'MockUSD', []);
  const solvent = await deployOne(op, 'Solvent', [token.address]);
  return { chainId: chain.id, token: token.address, solvent: solvent.address };
}

export const usd = (n: number) => BigInt(n) * 1_000_000n;

export async function fund(op: Operator, d: { token: Address; solvent: Address }, amount: bigint) {
  const token = artifact('MockUSD').abi;
  await send(op, d.token, token, 'mint', [op.account.address, amount]);
  await send(op, d.token, token, 'approve', [d.solvent, amount]);
  await send(op, d.solvent, artifact('Solvent').abi, 'depositReserve', [amount]);
}

export async function post(op: Operator, solvent: Address, rows: ReadonlyArray<readonly [Address, bigint]>) {
  const input = await op.sdk.encrypt({
    values: rows.map(([, value]) => ({ type: 'euint64' as const, value })),
    contractAddress: solvent,
    userAddress: op.account.address,
  });
  await send(op, solvent, artifact('Solvent').abi, 'setBalances', [
    rows.map(([customer]) => customer),
    input.encryptedValues,
    input.inputProof,
  ]);
}

export async function publish(op: Operator, solvent: Address) {
  const abi = artifact('Solvent').abi;
  const handle = (await publicClient.readContract({ address: solvent, abi, functionName: 'pendingResult' })) as Hex;
  const started = Date.now();
  const result = await op.sdk.decryption.decryptPublicValues([handle]);
  console.log(`public decrypt ${Date.now() - started} ms`);
  const solventNow = Boolean(result.clearValues[handle]);
  await send(op, solvent, abi, 'finalize', [solventNow, result.decryptionProof]);
  return solventNow;
}
